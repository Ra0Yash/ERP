# Security requirements

- Enforce authorization on the backend; frontend state is never an authority source.
- Check role, department, class, and assigned-record scope on protected operations; `IT_CELL_ADMIN` is explicitly permitted to log directly into and access all ERP portals (`/admin`, `/student`, `/library`, `/parent`, `/exam`, `/finance`) via the shared session without requiring separate student/guardian assignments, while all non-admin roles remain strictly role- and scope-restricted.
- Prevent users from assigning roles or permissions beyond their authority.
- Class Mentors are restricted to their assigned class for student account operations.
- Verify guardian-student relationships; parents can access only linked children and cannot edit marks, attendance, or results.
- Hash passwords securely; never store plaintext passwords or log credentials, tokens, or unnecessary personal data.
- Audit account creation, role changes, password resets, and deactivation.
- Use synthetic development data; protect sensitive student records and uploads.
- Soft-delete ordinary records and preserve deletion metadata; permanent deletion requires an approved audited process.
- Never connect coding agents directly to production databases.
- Payment workflows, when approved, need server-side verification, signed webhooks, idempotency, reconciliation, and refund tracking.
