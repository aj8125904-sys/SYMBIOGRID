# SymbioGrid Firestore Security Specification

## 1. Data Invariants
1. Default-deny catch-all closes all paths not explicitly matched.
2. Every `/users/{userId}` document belongs exclusively to `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
3. No client may set `role` to an admin privilege, inject shadow fields (`hasOnly`), or forge `uid` / `createdAt`.
4. PII (`email`) is split into `/users/{userId}/private/info` and readable/writable only by its verified owner.
5. `list` queries on `/users` and `/users/{userId}/private` are denied because each operator only accesses their own document by UID.
6. All timestamps (`createdAt`, `updatedAt`) must equal `request.time` on creation, and `createdAt` is immutable on update.
7. All string fields enforce explicit `size()` bounds and enum constraints synced verbatim with `firebase-blueprint.json`.

## 2. Dirty Dozen Rejected Payloads
1. Unauthenticated read/write to `/users/uid123`.
2. Verified user A reading user B's `/users/uidB/private/info`.
3. Unverified email (`email_verified: false`) attempting create/update on `/users/{uid}`.
4. Shadow field injection (`isAdmin: true`) on `/users/{uid}` create.
5. Identity spoofing (`uid: "otherUser"`) on `/users/{uid}` create.
6. Malformed oversized document ID (`userId` > 128 chars or containing spaces/symbols).
7. Invalid `cluster` or `role` value outside the `firebase-blueprint.json` enum.
8. Forged client `createdAt` timestamp != `request.time`.
9. Overwriting immutable `uid`, `authProvider`, or `createdAt` on update.
10. Oversized `plantName` (> 160 chars) or `displayName` (> 120 chars).
11. Cross-user `list` scraping of `/users`.
12. Deleting or poisoning `/users/{uid}/private/info` with mismatched `email` > 254 chars.
