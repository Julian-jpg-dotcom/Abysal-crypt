# Security Specification — Abyssal Crypt (Firestore & Google Auth)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: `/users/{userId}/private/{docId}` (specifically `profile`) contains the player's Google email and profile details. Only `request.auth.uid == userId` with `request.auth.token.email_verified == true` may read or write their own profile. No cross-user reads or collection listing are allowed.
2. **Cloud Save Ownership & Bounds**: `/users/{userId}/saves/{saveId}` (`saveId == 'main'`) stores game progression (`coins`, `highestFloor`, `totalKills`, `unlockedSkins`, `unlockedWeapons`, `upgrades`, `savedRun`, `controlPositions`). Only the verified owner (`request.auth.uid == userId`) can `get`, `create`, or `update` their save. Deletion is forbidden from clients.
3. **Key Whitelisting & Anti-Shadow-Fields**: Both `create` and `update` validate exact keys via `keys().hasAll(...) && keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
4. **Immutable Ownership & Temporal Integrity**: `uid` and `createdAt` cannot be modified after creation (`incoming().uid == existing().uid` and `incoming().createdAt == existing().createdAt`). `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. **Bounded Types & Arrays**: All numeric stats are clamped to sane integer bounds (`coins >= 0 && coins <= 10000000`, `highestFloor >= 1 && highestFloor <= 1000`, etc.), all strings have `.size()` caps, and arrays (`unlockedSkins`, `unlockedWeapons`) are bounded to `.size() >= 1 && .size() <= 10` with first-element type verification.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Read**: Read `/users/userA/saves/main` with `auth == null` -> DENIED.
2. **Unverified Email Write**: Write `/users/userA/private/profile` with `auth.token.email_verified == false` -> DENIED.
3. **Cross-User PII Read**: User B reads `/users/userA/private/profile` -> DENIED.
4. **Cross-User Save Hijack**: User B updates `/users/userA/saves/main` -> DENIED.
5. **UID Spoofing on Create**: User A creates `/users/userA/saves/main` with `uid: "userB"` -> DENIED.
6. **Ghost / Shadow Field Injection**: User A creates or updates `/users/userA/saves/main` with extra field `isAdmin: true` -> DENIED.
7. **Immutable `uid` Mutation**: User A updates `/users/userA/saves/main` changing `uid` -> DENIED.
8. **Client-Forged Timestamp**: User A writes `updatedAt` with a static Date instead of `serverTimestamp()` (`request.time`) -> DENIED.
9. **Path ID Poisoning**: User A tries to write `/users/userA/saves/invalid$id!with*badchars` -> DENIED by `isValidId(saveId)` and `saveId == 'main'`.
10. **Unbounded String / Denial-of-Wallet**: User A sends a 10,000-character `activeSkinId` -> DENIED by `.size() <= 64`.
11. **Array Exhaustion**: User A sends `unlockedSkins` with 50 items -> DENIED by `.size() <= 10`.
12. **Collection Scraping (`list`)**: User B queries `collection(db, 'users/userA/private')` or `collection(db, 'users/userA/saves')` -> DENIED (`allow list: if false` / owner-only `get`).
