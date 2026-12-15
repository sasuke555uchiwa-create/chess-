# Security Specification — Mirqab Chess Analyzer Firestore Rules

## 1. Data Invariants
1. **Strict User Isolation**: Every collection lives under `/users/{userId}/...`. No unauthenticated client or different UID can read, list, create, update, or delete another user's preferences, games, or puzzles (`request.auth != null && request.auth.uid == userId`).
2. **Path ID Hardening**: All document IDs (`userId`, `prefId`, `gameId`, `puzzleId`) must match `^[a-zA-Z0-9_\-]+$` and stay within `<= 128` characters. Preference document ID is locked to `'settings'`.
3. **Closed Schemas (`hasAll` + `hasOnly`)**: Ghost fields or oversized payloads (`pgn > 65536`, `fenBefore > 120`, oversized strings) are rejected on create and update.
4. **Immutable Creation Metadata**: `games/{gameId}.id` and `puzzles/{puzzleId}.id` / `createdAt` cannot be altered on update.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated `get` on `/users/uid1/preferences/settings`
2. Unauthenticated `create` on `/users/uid1/games/g1`
3. Cross-user `get` (`auth.uid = 'uid2'`) on `/users/uid1/games/g1`
4. Cross-user `list` (`auth.uid = 'uid2'`) on `/users/uid1/puzzles`
5. Cross-user `delete` (`auth.uid = 'uid2'`) on `/users/uid1/games/g1`
6. Unverified email write (`auth.token.email_verified = false`) on `/users/uid1/preferences/settings`
7. Shadow/ghost field injection (`isAdmin: true`) in `/users/uid1/preferences/settings`
8. Invalid `boardTheme` enum value (`"neon_hack"`) in `/users/uid1/preferences/settings`
9. Invalid `prefId` (`/users/uid1/preferences/other_doc`)
10. Oversized `gameId` (> 128 chars) or invalid chars (`../bad`) in `/users/uid1/games/{gameId}`
11. Out-of-bounds accuracy (`whiteAcc: 150`) or oversized `pgn` (> 65536 chars) in `/users/uid1/games/g1`
12. Invalid puzzle `classification: "best"` or negative `attempts: -1` in `/users/uid1/puzzles/p1`
