# BDP Naogaon Firebase Security Specification

## 1. Data Invariants
1. **Administrative Boundary**: Only authenticated, verified administrators whose UID exists in `/admins/{uid}` or matches designated executive roles (President, General Secretary, Treasurer) can write or modify official member records, resolution fees, verified payments, notices, and financial records.
2. **Immutability of Audit Logs**: Documents in `/audit_logs/{logId}` can only be created by authenticated administrators and can NEVER be updated or deleted by anyone (`allow update, delete: if false;`).
3. **Financial Protection**: Ordinary members cannot alter their own `assignedResolutionFee`, `paidResolutionFee`, `dueResolutionFee`, or `paymentVerificationStatus`. Transactions can only be marked as `CONFIRMED` or `REJECTED` by the Treasurer or President.
4. **Confidentiality of Grievances**: In `/assistance/{assistanceId}`, sensitive grievances marked `isConfidential == true` can only be read by the creator (`resource.data.submittedByUid == request.auth.uid`) or authorized administrators (President & GS).
5. **Private Information Isolation**: Unauthenticated guests can view public notices (`isPublic == true`), public documents, and public executive committee directories, but cannot view individual private financials, internal complaints, or audit histories.
6. **No Privilege Escalation**: Users cannot create or modify their own `/admins/{uid}` document or elevate their `role` field in `/users/{uid}`.
7. **Strict Field Validations**: All updates must satisfy `isValid[Entity]()` type, string length, and affected key constraints.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Adversary Payload 1 (Self-Assigned Admin)**: An unprivileged member attempts to write `{ role: "PRESIDENT" }` into `/admins/$(request.auth.uid)`. Expected: `PERMISSION_DENIED`.
2. **Adversary Payload 2 (Tampering Assigned Fee)**: A member sends an update to `/members/BDP-NAO-001` with `{ assignedResolutionFee: 0 }`. Expected: `PERMISSION_DENIED`.
3. **Adversary Payload 3 (Audit Log Deletion)**: An attacker sends a `delete()` request to `/audit_logs/AUDIT-001`. Expected: `PERMISSION_DENIED`.
4. **Adversary Payload 4 (Audit Log Modification)**: An attacker sends an `update()` request to `/audit_logs/AUDIT-001` attempting to alter `newValue`. Expected: `PERMISSION_DENIED`.
5. **Adversary Payload 5 (Self-Confirmation of Payment)**: A member sends an update to `/transactions/TX-99` setting `status: "CONFIRMED"` and `confirmedBy: "Myself"`. Expected: `PERMISSION_DENIED`.
6. **Adversary Payload 6 (Unauthenticated Financial Reading)**: A guest sends a query to `/audit_logs` without authentication. Expected: `PERMISSION_DENIED`.
7. **Adversary Payload 7 (Private Grievance Snooping)**: User B attempts to read `/assistance/REQ-001` created by User A. Expected: `PERMISSION_DENIED`.
8. **Adversary Payload 8 (Junk ID Injection)**: An attacker sends a write to `/members/` with an ID containing 2000 invalid characters. Expected: `PERMISSION_DENIED` via `isValidId()`.
9. **Adversary Payload 9 (Notice Content Poisoning)**: An unauthenticated guest attempts to create an official emergency notice. Expected: `PERMISSION_DENIED`.
10. **Adversary Payload 10 (Ghost Field Injection)**: An administrator update payload containing an unrecognized shadow field `{ isHacked: true }`. Expected: `PERMISSION_DENIED` via strict `affectedKeys()`.
11. **Adversary Payload 11 (Confidential Document Exfiltration)**: A guest attempts to read `/documents/DOC-SECRET` where `isConfidential == true`. Expected: `PERMISSION_DENIED`.
12. **Adversary Payload 12 (Negative Payment Amount Attack)**: An attacker creates a transaction with `{ amount: -50000 }`. Expected: `PERMISSION_DENIED` via validation rule `amount > 0`.

## 3. Test Runner Design
A test runner evaluates that:
- All 12 adversarial payloads result in immediate permission denial.
- Legitimate administrators can manage members, record audit entries, and confirm transactions.
- Ordinary members can read authorized records and submit assistance requests.
