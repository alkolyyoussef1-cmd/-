# TOMOX Security Rules Specification (Phase 0)

## 1. Core Data Invariants
1. **PII Isolation**: User email, 2FA flags, and blocked lists reside exclusively under `/users/{userId}/private/{docId}` and are readable/writable only by `isOwner(userId)` or `isAdmin()`.
2. **Role Escalation Prevention**: Users cannot assign `role: 'admin'` or `isVerified: true` on `/users/{userId}` creation or updates. Only `isAdmin()` can grant admin records under `/admins/{uid}`.
3. **Financial Integrity**: Users cannot submit a withdrawal with pre-approved or `paid` status—initial creation strictly enforces `status == 'submitted'`, positive `amountUnits`, and owner UID match. Only `isAdmin()` may transition withdrawals to `under_review`, `approved`, `processing`, `paid`, or `rejected`.
4. **Username Uniqueness**: `/usernames/{username}` enforces `^[a-z0-9_]{3,24}$` and ties ownership to `request.auth.uid` so duplicate usernames are rejected atomically.
5. **Query Enforcer**: Every `allow list` clause evaluates `resource.data` against `request.auth.uid`, public visibility flags, or `isAdmin()`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/wallets/userA`
2. Unauthenticated write on `/posts/post1`
3. User A creating `/users/userA` with `role: 'admin'` or `isVerified: true`
4. User A updating `/users/userB` bio or followersCount
5. User A reading `/users/userB/private/settings` (PII leak attempt)
6. User A creating `/withdrawals/w1` with `status: 'paid'` instead of `'submitted'`
7. User A updating `/withdrawals/w1` from `'submitted'` to `'approved'`
8. User A creating `/giftTransactions/tx1` with `senderUid: 'userB'` (identity spoofing)
9. User A updating `/platformConfig/global` commissionRatePercent to `0`
10. User A listing `/notifications` without scoping to `recipientUid == request.auth.uid`
11. User A injecting a 2KB document ID into `/posts/{postId}`
12. User A writing an unverified email spoofing claim to `/admins/userA`
