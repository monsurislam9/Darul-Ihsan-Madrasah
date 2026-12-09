# Security Specification

## Data Invariants
1. Students cannot be added or updated without valid name, fatherName, classId, and status.
2. Exam marks must reference valid examId, studentId, and subjectId.
3. Fee transactions must include valid studentId, amountPaid, and receiptNo.
4. Settings must contain valid school name and academic year.

## Dirty Dozen Payloads Test Matrix
1. **Empty Student Name**: Reject payload missing required field `name`.
2. **Invalid ID Character Infiltration**: Path variable injection containing spaces or control characters.
3. **Negative Fee Amount**: Reject negative `amountPaid` values.
4. **Invalid Mark Boundary**: Reject mark record with negative `marksObtained` or non-numeric values.
5. **Ghost Properties Update**: Reject updates with unapproved shadow schema fields.
6. **Student Status Manipulation**: Reject unknown enum values for student status.
7. **Attendance Status Manipulation**: Reject status values not in `['present', 'absent', 'late', 'leave']`.
8. **Orphaned Mark Record**: Mark created without valid exam or subject references.
9. **Tampered Receipt Number**: Modify receipt number after creation.
10. **Arbitrary Collection Insertion**: Creating documents in unauthorized top-level collections.
11. **Denial of Wallet Document Size Attack**: Payload strings exceeding max size boundaries.
12. **Unvalidated Admin Impersonation**: Forbidding unverified credentials.
