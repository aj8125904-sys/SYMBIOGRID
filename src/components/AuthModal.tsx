import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  History,
  Lock,
  LogOut,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  auth,
  signInWithGooglePopup,
  syncGoogleProfileToFirestore,
} from '../lib/firebase';
import {
  ALL_CLUSTERS,
  type ClusterZone,
  type OtpChallengeResponse,
  type SecurityAuditEntry,
  type UserProfile,
  type UserRole,
} from '../lib/types';

const CLUSTERS: ClusterZone[] = ALL_CLUSTERS;

const ROLES: UserRole[] = [
  'Plant Manager',
  'Sustainability Head',
  'By-Product Buyer',
  'Energy Auditor',
];

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile | null;
  sessionToken?: string | null;
  onAuthSuccess: (user: UserProfile, token?: string) => void;
  onLogout: () => void;
  onNotify?: (text: string, tone?: 'success' | 'info' | 'error') => void;
}

export function AuthModal({
  isOpen,
  onClose,
  user,
  sessionToken,
  onAuthSuccess,
  onLogout,
  onNotify,
}: AuthModalProps) {
  const [modalView, setModalView] = useState<'auth' | 'audit'>('auth');
  const [step, setStep] = useState<'phone' | 'verify'>('phone');
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState(user?.name || '');
  const [plantName, setPlantName] = useState(user?.plantName || '');
  const [cluster, setCluster] = useState<ClusterZone>(user?.cluster || 'Pune-Chakan Auto Hub');
  const [role, setRole] = useState<UserRole>(user?.role || 'Plant Manager');

  const [challenge, setChallenge] = useState<OtpChallengeResponse | null>(null);
  const [selectedChannel, setSelectedChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [otpInput, setOtpInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);
  const [auditLogs, setAuditLogs] = useState<SecurityAuditEntry[]>([]);
  const [auditFilter, setAuditFilter] = useState<string>('ALL');
  const [auditLoading, setAuditLoading] = useState(false);
  const [launchedChannels, setLaunchedChannels] = useState<Array<'whatsapp' | 'sms'>>([]);
  const [resendLeftSec, setResendLeftSec] = useState(0);
  const [launchingChannel, setLaunchingChannel] = useState<'whatsapp' | 'sms' | null>(null);
  // Strictly in-memory native scheme URLs (whatsapp://send & sms:) — never saved
  // to localStorage/sessionStorage, never copied to clipboard, never rendered in UI.
  const nativeLaunchRef = useRef<{ whatsappUrl?: string; smsUrl?: string }>({});

  const clearNativeLaunchUrls = () => {
    nativeLaunchRef.current = {};
  };

  const loadAuditLogs = async () => {
    setAuditLoading(true);
    try {
      const r = await fetch('/api/audit');
      if (r.ok) {
        const d = await r.json();
        setAuditLogs((d.logs || []) as SecurityAuditEntry[]);
      }
    } catch {
      onNotify?.('Could not refresh security audit log.', 'error');
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && modalView === 'audit') {
      void loadAuditLogs();
    }
  }, [isOpen, modalView]);

  useEffect(() => {
    if (!challenge) {
      setResendLeftSec(0);
      return;
    }
    const update = () => {
      const ms = new Date(challenge.resendAvailableAt).getTime() - Date.now();
      setResendLeftSec(Math.max(0, Math.ceil(ms / 1000)));
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [challenge]);

  useEffect(() => {
    if (!isOpen) {
      clearNativeLaunchUrls();
    }
    return () => {
      clearNativeLaunchUrls();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredAuditLogs =
    auditFilter === 'ALL'
      ? auditLogs
      : auditLogs.filter((l) => l.eventType === auditFilter);

  const exportAuditCsv = () => {
    const header = 'Timestamp,Event,Severity,Actor,Detail';
    const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = filteredAuditLogs.map((l) =>
      [l.timestamp, l.eventType, l.severity, l.actor, l.detail].map(esc).join(',')
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `symbiogrid-security-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(`Exported ${filteredAuditLogs.length} audit events to CSV.`, 'success');
  };

  const fetchNativeLaunchUrls = async (challengeId: string, dispatchToken: string) => {
    try {
      const resp = await fetch('/api/auth/launch-target', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId, dispatchToken }),
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as { whatsappUrl?: string; smsUrl?: string };
      nativeLaunchRef.current = {
        whatsappUrl: data.whatsappUrl,
        smsUrl: data.smsUrl,
      };
      return nativeLaunchRef.current;
    } catch {
      return null;
    }
  };

  const requestNewChallenge = async () => {
    setError(null);
    setLoading(true);
    setLaunchedChannels([]);
    clearNativeLaunchUrls();
    try {
      const resp = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, countryCode, name, plantName, cluster, role }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not generate OTP challenge.');
        return;
      }
      const nextChallenge = data as OtpChallengeResponse;
      setChallenge(nextChallenge);
      setStep('verify');
      setOtpInput('');
      // Prefetch native app deep links into memory so button taps launch synchronously
      // inside the browser user gesture (prevents Android/ColorOS/iOS blocking).
      void fetchNativeLaunchUrls(nextChallenge.challengeId, nextChallenge.dispatchToken);
      onNotify?.(
        data.deliveryMode === 'gateway'
          ? 'Verification code sent to your phone.'
          : 'Verification code ready. Open WhatsApp or Messages.',
        'info'
      );
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault();
    await requestNewChallenge();
  };

  const isMobileUa =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isInIframe = (() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();
  const directAppUrl = typeof window !== 'undefined' ? window.location.href : '';

  const triggerNativeUri = (uri: string) => {
    if (isMobileUa) {
      if (isInIframe) {
        try {
          if (window.top) {
            window.top.location.href = uri;
            return;
          }
        } catch {
          // Cross-origin preview iframe forbids window.top assignment; fall through.
        }
      }
      window.location.href = uri;
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = uri;
    anchor.rel = 'noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const handleOpenNativeApp = async (channel: 'whatsapp' | 'sms') => {
    if (!challenge) return;
    setError(null);
    const cached =
      channel === 'whatsapp'
        ? nativeLaunchRef.current.whatsappUrl
        : nativeLaunchRef.current.smsUrl;

    if (cached) {
      triggerNativeUri(cached);
      window.setTimeout(() => {
        setSelectedChannel(channel);
        setLaunchedChannels((prev) => (prev.includes(channel) ? prev : [...prev, channel]));
        onNotify?.(`Opening ${channel === 'whatsapp' ? 'WhatsApp' : 'Messages'}...`, 'info');
      }, 150);
      return;
    }

    setLaunchingChannel(channel);
    try {
      const resolved = await fetchNativeLaunchUrls(challenge.challengeId, challenge.dispatchToken);
      const uri = channel === 'whatsapp' ? resolved?.whatsappUrl : resolved?.smsUrl;
      if (!uri) {
        setError('Could not prepare app link. Please request a new code.');
        return;
      }
      triggerNativeUri(uri);
      setSelectedChannel(channel);
      setLaunchedChannels((prev) => (prev.includes(channel) ? prev : [...prev, channel]));
      onNotify?.(`Opening ${channel === 'whatsapp' ? 'WhatsApp' : 'Messages'}...`, 'info');
    } finally {
      setLaunchingChannel(null);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setError(null);
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: challenge.challengeId,
          otp: otpInput,
          channel: selectedChannel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'OTP verification failed.');
        return;
      }
      onAuthSuccess(data.user as UserProfile, data.token as string);
      onNotify?.(`Signed in via ${selectedChannel === 'whatsapp' ? 'WhatsApp' : 'SMS'} OTP.`, 'success');
      clearNativeLaunchUrls();
      setStep('phone');
      setChallenge(null);
      setOtpInput('');
      setLaunchedChannels([]);
    } catch {
      setError('Network error during OTP verification.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const profile = await signInWithGooglePopup();
      onAuthSuccess(profile);
      onNotify?.(`Signed in as ${profile.name}.`, 'success');
      setName(profile.name);
      setPlantName(profile.plantName);
      setCluster(profile.cluster);
      setRole(profile.role);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Google sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setError('Browser blocked the Google sign-in popup. Please allow popups and try again.');
      } else {
        setError('Could not complete Google Sign-In. Please try again or use WhatsApp/SMS OTP.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setProfileSaved(false);
    setLoading(true);
    try {
      if (user?.authProvider === 'google' && auth.currentUser) {
        const updated = await syncGoogleProfileToFirestore(auth.currentUser, {
          displayName: name || user.name,
          plantName: plantName || user.plantName,
          cluster,
          role,
        });
        onAuthSuccess(updated);
        setProfileSaved(true);
        onNotify?.('Operator profile saved.', 'success');
        return;
      }

      const resp = await fetch('/api/auth/profile', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
        },
        body: JSON.stringify({ name, plantName, cluster, role }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not update profile.');
        return;
      }
      onAuthSuccess(data.user as UserProfile);
      setProfileSaved(true);
      onNotify?.('Profile saved.', 'success');
    } catch {
      setError('Network error saving profile.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#120B38]/90 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-lg max-h-[85dvh] sm:max-h-[92vh] flex flex-col overflow-hidden rounded-3xl bg-[#1A104F] border-4 border-[#F8CA48] text-[#FFF8E7] mood-comic-card">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4 bg-[#7B141A] border-b-2 border-[#F8CA48]">
          <div>
            <h2 id="auth-modal-title" className="font-poster text-2xl text-[#F8CA48] tracking-wide">
              {user ? 'ACCOUNT & SECURITY' : 'SIGN IN / REGISTER'}
            </h2>
            <p className="text-xs text-[#FDE9B6] mt-0.5">
              WhatsApp, SMS &amp; Google Sign-In
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication dialog"
            className="w-9 h-9 rounded-full bg-[#F8CA48] text-[#120B38] flex items-center justify-center hover:bg-[#FFD966]"
          >
            <X className="w-5 h-5 stroke-[2.5]" />
          </button>
        </div>

        {/* Sub-view Switcher */}
        <div className="shrink-0 flex border-b border-[#F8CA48]/25 bg-[#120B38] px-5 sm:px-6">
          <button
            type="button"
            onClick={() => setModalView('auth')}
            className={`py-3 pr-5 text-xs font-extrabold border-b-3 transition-colors ${
              modalView === 'auth'
                ? 'border-[#F8CA48] text-[#F8CA48]'
                : 'border-transparent text-[#FDE9B6]/70 hover:text-[#FFF8E7]'
            }`}
          >
            Login &amp; Profile
          </button>
          <button
            type="button"
            onClick={() => setModalView('audit')}
            className={`flex items-center gap-1.5 py-3 px-4 text-xs font-extrabold border-b-3 transition-colors ${
              modalView === 'audit'
                ? 'border-[#F8CA48] text-[#F8CA48]'
                : 'border-transparent text-[#FDE9B6]/70 hover:text-[#FFF8E7]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Security Audit Log
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 pb-8">
          {modalView === 'audit' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#120B38] border border-[#F8CA48]/35 px-3.5 py-2.5">
                <select
                  aria-label="Filter security audit events"
                  value={auditFilter}
                  onChange={(e) => setAuditFilter(e.target.value)}
                  className="rounded-lg bg-[#1A104F] border border-[#F8CA48]/35 px-2.5 py-1.5 text-xs font-bold text-[#FFF8E7]"
                >
                  <option value="ALL">All Events ({auditLogs.length})</option>
                  {Array.from(new Set(auditLogs.map((l) => l.eventType))).map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void loadAuditLogs()}
                    disabled={auditLoading}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-full bg-[#27186A] border border-[#F8CA48]/40 text-[#FDE9B6] hover:border-[#F8CA48] disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${auditLoading ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                  <button
                    type="button"
                    onClick={exportAuditCsv}
                    disabled={filteredAuditLogs.length === 0}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs font-extrabold rounded-full bg-[#F8CA48] text-[#120B38] hover:bg-[#FFD966] disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-[#F8CA48]/15 rounded-xl bg-[#120B38] border border-[#F8CA48]/30">
                {filteredAuditLogs.length === 0 ? (
                  <div className="p-4 text-xs text-[#FDE9B6]/70 text-center">No matching security events recorded.</div>
                ) : (
                  filteredAuditLogs.map((log) => (
                    <div key={log.id} className="px-4 py-3 text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono font-bold ${
                            log.severity === 'warn'
                              ? 'text-[#F6B6A5]'
                              : log.severity === 'lock'
                                ? 'text-[#CBA7F5]'
                                : 'text-[#D2F27D]'
                          }`}
                        >
                          {log.eventType}
                        </span>
                        <span className="font-mono text-[10px] text-[#FDE9B6]/70">
                          {new Date(log.timestamp).toLocaleTimeString('en-IN', { hour12: false })}
                        </span>
                      </div>
                      <div className="text-[#FFF8E7]">{log.detail}</div>
                      <div className="text-[10px] text-[#FDE9B6]/60 font-mono">Actor: {log.actor}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-4 rounded-xl bg-[#7B141A] border-2 border-[#F8CA48] px-4 py-3 text-xs font-bold text-[#FFF8E7]">
                  {error}
                </div>
              )}

              {user ? (
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="rounded-xl bg-[#120B38] border border-[#F8CA48]/35 p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#FDE9B6]/75">
                        {user.authProvider === 'google' ? 'Verified Account' : 'Verified Phone'}
                      </span>
                      <span className="font-mono text-[#FFF8E7] tabular-nums">{user.phoneMasked}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#FDE9B6]/75">Linked Login Channels</span>
                      <span className="text-[#D2F27D] font-bold">
                        {user.verifiedChannels
                          .map((c) => (c === 'whatsapp' ? 'WhatsApp' : c === 'google' ? 'Google (Firebase)' : 'SMS'))
                          .join(' · ')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#FDE9B6]/75 shrink-0">Storage Encryption</span>
                      <span className="font-mono text-[#CBA7F5] text-right truncate">
                        {user.encryptionScheme}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block text-xs font-bold text-[#FDE9B6]">
                      Full Name
                      <input
                        type="text"
                        value={name || user.name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                      />
                    </label>
                    <label className="block text-xs font-bold text-[#FDE9B6]">
                      Plant / Organization
                      <input
                        type="text"
                        value={plantName || user.plantName}
                        onChange={(e) => setPlantName(e.target.value)}
                        required
                        className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block text-xs font-bold text-[#FDE9B6]">
                      Industrial Cluster
                      <select
                        value={cluster}
                        onChange={(e) => setCluster(e.target.value as ClusterZone)}
                        className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                      >
                        {CLUSTERS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-bold text-[#FDE9B6]">
                      Operational Role
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value as UserRole)}
                        className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {profileSaved && (
                    <div className="flex items-center gap-2 text-xs font-bold text-[#D2F27D]">
                      <CheckCircle2 className="w-4 h-4" />
                      Encrypted profile updated on server.
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-3 border-t border-[#F8CA48]/20">
                    <button
                      type="button"
                      onClick={onLogout}
                      className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#F6B6A5] hover:text-[#FFF8E7]"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign out
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="px-5 py-2 text-xs font-extrabold rounded-full bg-[#F8CA48] text-[#120B38] hover:bg-[#FFD966] disabled:opacity-50"
                    >
                      {loading ? 'Saving...' : 'Save profile'}
                    </button>
                  </div>
                </form>
              ) : step === 'phone' ? (
                <div className="space-y-5">
                  {/* Method 1: Live Firebase Google Sign-In Popup */}
                  <button
                    type="button"
                    disabled={googleLoading}
                    onClick={() => void handleGoogleSignIn()}
                    className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-full bg-[#FFF8E7] hover:bg-[#FDE9B6] disabled:opacity-60 text-[#120B38] border-2 border-[#120B38] text-sm font-extrabold mood-comic-card transition-transform hover:-translate-y-0.5"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                      />
                    </svg>
                    {googleLoading ? 'Opening Google Sign-In...' : 'Continue with Google'}
                  </button>

                  <div className="flex items-center gap-3 text-[11px] font-bold text-[#FDE9B6]/60 uppercase tracking-widest">
                    <span className="h-px flex-1 bg-[#F8CA48]/25" />
                    OR SIGN IN WITH PHONE
                    <span className="h-px flex-1 bg-[#F8CA48]/25" />
                  </div>

                  {/* Unified WhatsApp + SMS Verification */}
                  <form onSubmit={handleRequestOtp} className="space-y-4">
                    <p className="text-xs text-[#FDE9B6]/90 leading-relaxed">
                      Enter your mobile number to verify your account with a 6-digit code in WhatsApp or Messages.
                    </p>

                    <div>
                      <label className="block text-xs font-bold text-[#FDE9B6] mb-1.5" htmlFor="auth-phone-input">
                        Mobile Number (WhatsApp &amp; SMS unified)
                      </label>
                      <div className="flex gap-2">
                        <select
                          aria-label="Country code"
                          value={countryCode}
                          onChange={(e) => setCountryCode(e.target.value)}
                          className="w-24 rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-2.5 py-2.5 text-sm font-mono text-[#FFF8E7]"
                        >
                          <option value="+91">+91</option>
                          <option value="+1">+1</option>
                          <option value="+44">+44</option>
                          <option value="+971">+971</option>
                        </select>
                        <input
                          id="auth-phone-input"
                          type="tel"
                          inputMode="numeric"
                          required
                          placeholder="98204 51230"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="flex-1 rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2.5 text-sm font-mono text-[#FFF8E7] placeholder:text-[#FDE9B6]/40"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block text-xs font-bold text-[#FDE9B6]">
                        Full Name
                        <input
                          type="text"
                          required
                          placeholder="Aarav Kulkarni"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7] placeholder:text-[#FDE9B6]/40"
                        />
                      </label>
                      <label className="block text-xs font-bold text-[#FDE9B6]">
                        Plant / Company
                        <input
                          type="text"
                          required
                          placeholder="Chakan Precision Forge"
                          value={plantName}
                          onChange={(e) => setPlantName(e.target.value)}
                          className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7] placeholder:text-[#FDE9B6]/40"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block text-xs font-bold text-[#FDE9B6]">
                        Industrial Cluster
                        <select
                          value={cluster}
                          onChange={(e) => setCluster(e.target.value as ClusterZone)}
                          className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                        >
                          {CLUSTERS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-xs font-bold text-[#FDE9B6]">
                        Role
                        <select
                          value={role}
                          onChange={(e) => setRole(e.target.value as UserRole)}
                          className="mt-1.5 w-full rounded-lg bg-[#120B38] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7]"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 text-sm font-extrabold rounded-full bg-[#F8CA48] text-[#120B38] hover:bg-[#FFD966] disabled:opacity-50 mood-ticket-shadow"
                    >
                      {loading ? 'Sending code...' : 'Continue with WhatsApp / SMS'}
                    </button>
                  </form>
                </div>
              ) : (
                challenge && (
                  <div className="space-y-3.5 sm:space-y-4">
                    <div className="rounded-xl bg-[#120B38] border border-[#F8CA48]/35 p-3 sm:p-4 space-y-1">
                      <div className="flex items-center gap-2 text-sm font-bold text-[#FFF8E7]">
                        <Lock className="w-4 h-4 text-[#F8CA48]" />
                        Verify your number
                      </div>
                      <p className="text-xs text-[#FDE9B6]/90 leading-relaxed">
                        {challenge.deliveryMode === 'gateway' ? (
                          <>
                            We sent a 6-digit code to <span className="font-mono text-[#FFF8E7]">{challenge.maskedPhone}</span>. Enter it below to sign in.
                          </>
                        ) : (
                          <>
                            Open WhatsApp or Messages below for <span className="font-mono text-[#FFF8E7]">{challenge.maskedPhone}</span>, then enter your 6-digit verification code.
                          </>
                        )}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                      <button
                        type="button"
                        disabled={launchingChannel === 'whatsapp'}
                        onClick={() => void handleOpenNativeApp('whatsapp')}
                        className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 sm:py-3 rounded-full text-xs font-extrabold whitespace-nowrap border-2 transition-colors disabled:opacity-60 ${
                          selectedChannel === 'whatsapp'
                            ? 'bg-[#D2F27D] text-[#120B38] border-[#120B38]'
                            : 'bg-[#27186A] text-[#FFF8E7] border-[#F8CA48]/40 hover:border-[#F8CA48]'
                        }`}
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" />
                        <span>
                          {launchingChannel === 'whatsapp'
                            ? 'Opening WhatsApp...'
                            : launchedChannels.includes('whatsapp')
                              ? 'Open WhatsApp again'
                              : 'Open WhatsApp'}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </button>

                      <button
                        type="button"
                        disabled={launchingChannel === 'sms'}
                        onClick={() => void handleOpenNativeApp('sms')}
                        className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 sm:py-3 rounded-full text-xs font-extrabold whitespace-nowrap border-2 transition-colors disabled:opacity-60 ${
                          selectedChannel === 'sms'
                            ? 'bg-[#CBA7F5] text-[#120B38] border-[#120B38]'
                            : 'bg-[#27186A] text-[#FFF8E7] border-[#F8CA48]/40 hover:border-[#F8CA48]'
                        }`}
                      >
                        <MessageSquare className="w-4 h-4 shrink-0" />
                        <span>
                          {launchingChannel === 'sms'
                            ? 'Opening Messages...'
                            : launchedChannels.includes('sms')
                              ? 'Open Messages again'
                              : 'Open Messages'}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </div>

                    {isInIframe && directAppUrl && (
                      <div className="rounded-xl bg-[#120B38]/80 border border-[#F8CA48]/25 px-3.5 py-2.5 text-[11px] text-[#FDE9B6]/85 leading-relaxed flex flex-wrap items-center justify-between gap-2">
                        <span>Running inside preview. If apps don&apos;t switch automatically, open SymbioGrid in your phone browser.</span>
                        <a
                          href={directAppUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-extrabold text-[#F8CA48] hover:underline whitespace-nowrap"
                        >
                          Open in browser
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-[#FDE9B6]/75">
                      <span>Didn&apos;t receive a code?</span>
                      <button
                        type="button"
                        disabled={loading || resendLeftSec > 0}
                        onClick={() => void requestNewChallenge()}
                        className="font-extrabold text-[#F8CA48] hover:underline disabled:opacity-50 disabled:no-underline"
                      >
                        {resendLeftSec > 0 ? `Resend in ${resendLeftSec}s` : 'Resend code'}
                      </button>
                    </div>

                    <form onSubmit={handleVerifyOtp} className="space-y-3 pt-2 border-t border-[#F8CA48]/20">
                      <div>
                        <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                          <label htmlFor="otp-verify-input" className="text-xs font-bold text-[#FDE9B6]">
                            Enter 6-digit OTP
                          </label>
                          <span className="text-xs font-semibold text-[#F8CA48] whitespace-nowrap">Expires in 5 min</span>
                        </div>
                        <input
                          id="otp-verify-input"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          required
                          placeholder="••••••"
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          className="w-full rounded-xl bg-[#120B38] border-2 border-[#F8CA48]/60 px-4 py-2.5 text-center text-2xl font-mono tracking-[0.45em] text-[#FFF8E7] placeholder:text-[#FDE9B6]/30 focus:border-[#F8CA48] focus:outline-none tabular-nums"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            clearNativeLaunchUrls();
                            setStep('phone');
                            setChallenge(null);
                            setError(null);
                          }}
                          className="px-4 py-2.5 text-xs font-bold text-[#FDE9B6] rounded-full bg-[#27186A]"
                        >
                          Change number
                        </button>
                        <button
                          type="submit"
                          disabled={loading || otpInput.length !== 6}
                          className="flex-1 py-2.5 text-sm font-extrabold rounded-full bg-[#F8CA48] text-[#120B38] hover:bg-[#FFD966] disabled:opacity-50"
                        >
                          {loading ? 'Verifying...' : 'Verify & Sign In'}
                        </button>
                      </div>
                    </form>
                  </div>
                )
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
