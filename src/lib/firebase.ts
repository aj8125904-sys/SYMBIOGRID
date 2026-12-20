import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { ClusterZone, UserProfile, UserRole } from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

const DEFAULT_CLUSTER: ClusterZone = 'Pune-Chakan Auto Hub';
const DEFAULT_ROLE: UserRole = 'Plant Manager';

function clampStr(val: string | null | undefined, maxLen: number, fallback: string): string {
  const cleaned = (val || '').trim();
  if (!cleaned) return fallback.slice(0, maxLen);
  return cleaned.slice(0, maxLen);
}

function maskEmail(email: string | null): string {
  if (!email) return 'Google Account';
  const [user, domain] = email.split('@');
  if (!user || !domain) return email;
  const shown = user.length <= 2 ? user[0] : `${user.slice(0, 2)}•••`;
  return `${shown}@${domain}`;
}

export function firebaseUserToProfile(
  fbUser: User,
  overrides?: Partial<{ displayName: string; plantName: string; cluster: ClusterZone; role: UserRole }>
): UserProfile {
  return {
    id: fbUser.uid,
    phoneMasked: maskEmail(fbUser.email),
    email: fbUser.email || undefined,
    name: clampStr(overrides?.displayName || fbUser.displayName, 120, 'Plant Operator'),
    plantName: clampStr(overrides?.plantName, 160, 'Industrial Pilot Facility'),
    cluster: overrides?.cluster || DEFAULT_CLUSTER,
    role: overrides?.role || DEFAULT_ROLE,
    verifiedChannels: ['google'],
    authProvider: 'google',
    encryptionScheme: 'Firebase Auth (Google OAuth) + Zero-Trust Firestore Rules',
    lastVerifiedAt: new Date().toISOString(),
  };
}

export async function syncGoogleProfileToFirestore(
  fbUser: User,
  overrides?: Partial<{ displayName: string; plantName: string; cluster: ClusterZone; role: UserRole }>
): Promise<UserProfile> {
  const userPath = `users/${fbUser.uid}`;
  const privatePath = `users/${fbUser.uid}/private/info`;
  const userRef = doc(db, 'users', fbUser.uid);

  let existingData: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) existingData = snap.data() as Record<string, unknown>;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const displayName = clampStr(
    overrides?.displayName || (existingData?.displayName as string) || fbUser.displayName,
    120,
    'Plant Operator'
  );
  const plantName = clampStr(
    overrides?.plantName || (existingData?.plantName as string),
    160,
    'Industrial Pilot Facility'
  );
  const cluster = (overrides?.cluster || (existingData?.cluster as ClusterZone) || DEFAULT_CLUSTER) as ClusterZone;
  const role = (overrides?.role || (existingData?.role as UserRole) || DEFAULT_ROLE) as UserRole;

  if (!existingData) {
    try {
      await setDoc(userRef, {
        uid: fbUser.uid,
        displayName,
        plantName,
        cluster,
        role,
        authProvider: 'google',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  } else if (overrides) {
    try {
      await updateDoc(userRef, {
        displayName,
        plantName,
        cluster,
        role,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  }

  if (fbUser.email) {
    const privateRef = doc(db, 'users', fbUser.uid, 'private', 'info');
    try {
      const pSnap = await getDoc(privateRef);
      if (!pSnap.exists()) {
        await setDoc(privateRef, {
          uid: fbUser.uid,
          email: fbUser.email.slice(0, 254),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (pSnap.data()?.email !== fbUser.email) {
        await updateDoc(privateRef, {
          email: fbUser.email.slice(0, 254),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }

  return firebaseUserToProfile(fbUser, { displayName, plantName, cluster, role });
}

export async function signInWithGooglePopup(
  overrides?: Partial<{ displayName: string; plantName: string; cluster: ClusterZone; role: UserRole }>
): Promise<UserProfile> {
  const result = await signInWithPopup(auth, googleProvider);
  try {
    return await syncGoogleProfileToFirestore(result.user, overrides);
  } catch {
    // Still honor verified Firebase Auth session even if Firestore rules propagate slowly
    return firebaseUserToProfile(result.user, overrides);
  }
}

export async function signOutFirebase(): Promise<void> {
  if (auth.currentUser) {
    await signOut(auth);
  }
}
