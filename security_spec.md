# FOMO Security Specification & Hardened Firestore Audit

## 1. Data Invariants

1. **Owner-Only PII & Financial Isolation**: Every user profile (`/users/{userId}`) and all financial subcollections (`incomes`, `expenses`, `budgets`, `goals`, `detected_transactions`, `recurring_rules`) are strictly readable and writable only by the authenticated, email-verified user whose `request.auth.uid` equals `userId`.
2. **Identity & Parent Integrity**: Every subcollection document must declare `userId == request.auth.uid`, match an existing parent `/users/{userId}` document, and keep `userId` and `createdAt` immutable after creation.
3. **Strict Schema & Bounds**: Unknown shadow fields are rejected via `hasAll` + `hasOnly`; all strings enforce explicit `.size()` bounds; dates must match `YYYY-MM-DD`; amounts must be positive (`> 0`, except `current_amount >= 0` for savings goals); `pending_due_dates` arrays on recurring rules are bounded (`<= 12` valid date strings).
4. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal server `request.time`.
5. **Terminal & Type Integrity**: Once a `detected_transactions` record transitions from `pending` to `confirmed` or `ignored`, subsequent updates are rejected; `recurring_rules.type` (`income` or `expense`) is immutable after creation.

## 2. The "Dirty Dozen" Attack Payloads

1. **Cross-User Profile Read**: Authenticated User B attempts `get(/users/userA)`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: User with `email_verified: false` attempts to create `/users/{uid}`. Expected: `PERMISSION_DENIED`.
3. **UID Spoofing on Create**: User A creates `/users/userA/incomes/inc1` with `userId: "userB"`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection**: User A creates an expense or recurring rule with extra field `isAdmin: true` or `role: "superuser"`. Expected: `PERMISSION_DENIED`.
5. **Path ID Poisoning**: User A writes to `/users/userA/expenses/bad$$id!!` or a 500-char ID. Expected: `PERMISSION_DENIED`.
6. **Negative / Zero Amount**: User A creates an expense or recurring rule with `amount: -500` or `amount: 0`. Expected: `PERMISSION_DENIED`.
7. **Forged Client Timestamp**: User A creates a goal or recurring rule with `createdAt` set to a past client timestamp instead of `request.time`. Expected: `PERMISSION_DENIED`.
8. **Immutable Field Tampering**: User A updates an income or recurring rule attempting to change `createdAt`, `userId`, or `type`. Expected: `PERMISSION_DENIED`.
9. **Resource Exhaustion String / Array**: User A injects a 10,000-character string into `description` or >12 elements into `pending_due_dates`. Expected: `PERMISSION_DENIED`.
10. **Invalid Date Format**: User A creates an income entry or recurring rule with `transaction_date: "12/16/2026"` instead of `YYYY-MM-DD`. Expected: `PERMISSION_DENIED`.
11. **Terminal State Replay on Smart Detection**: User A attempts to revert a `confirmed` detected transaction back to `pending` or re-link it. Expected: `PERMISSION_DENIED`.
12. **Blanket Collection Enumeration**: User B queries `list(/users/userA/recurring_rules)` or root `list(/users)`. Expected: `PERMISSION_DENIED`.
