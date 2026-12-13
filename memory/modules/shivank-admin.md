# Shivank — Admin Portal

**Path:** `modules/shivank-admin`  
**Owner:** Shivank  
**Status:** Admin core and independent-review fixes were merged through PR #1 on 2026-12-13. Follow-up dashboard/bootstrap/policy-test work is in draft PR #6 from `shivank`.

## Implemented

- Shared ERP frontend shell with responsive admin navigation, login, session handling, password change, dashboard, user/role administration, department administration, audit log view, and role-delegation settings.
- Express/Mongoose routes and models for accounts, departments, audit events, and admin settings.
- Account creation with generated login IDs and one-time temporary passwords; first login requires a password change. Account activation/deactivation, reset, role filtering, search, and server-side pagination are supported.
- Department create/update/activate/deactivate, faculty counts, HOD assignment by active HOD login ID, department status filtering, and department-scoped access.
- Dashboard reports active student login-account counts, active faculty and department counts, and real audit events. Student-account counts are not official enrollment totals. Data owned by student, finance, academics, attendance, and examinations remains unavailable for college-wide summaries until owner APIs connect.
- Parent-account creation fails closed until a verified guardian/student link integration is available. IT Cell administrator provisioning is kept to the bootstrap process.

## Security and ownership rules

- Backend enforces role and assigned department/class scope, temporary-password gates, CSRF checks, login throttling, secure cookie settings, password hashing, input validation, and audit records for sensitive account/delegation/department changes.
- Admin mutations require session CSRF. Target management must satisfy both the delegation matrix and the actor's department/class scope. A HOD cannot manage peer HOD accounts under the default delegation matrix.
- Password reset/change deletes the target's other session records from Mongo's `sessions` collection by matching the serialized `session.userId`; change-password retains only the current session until it is regenerated.
- Failed login attempts use IP and normalized login ID rate limits; successful requests do not count toward the failed-attempt limit. Admin temporary-password responses are marked no-store.
- A Class Mentor can create/manage student login accounts only for their assigned class. Student profile/admission data stays owned by the Student Portal.
- Admin controls; department workflows stay with their owning modules. No payment gateway or duplicate student records.
- Built-in `node:test` policy tests cover peer-HOD denial, department and class scope, CSRF checks for mutation methods, studentId role validation, and narrowed delegation. They do not replace database-backed HTTP authorization tests.

## Known integration gaps

- Finance, examinations, gate passes, notifications, and cross-module reports lack owner APIs/configuration. Student Portal has personal course/attendance/timetable routes, but no college-wide admin aggregate contract; those dashboard summaries remain placeholders.
- Student/faculty profile details beyond account identity and assignments require the owning module's data contracts.
- Local MongoDB/API startup, bootstrap duplicate protection, health, login, dashboard, web loading/proxy, and the Department partial unique index were verified on 2026-12-13. Pure authorization policy tests pass; full mutation/HTTP authorization flows remain unverified.
- Current installed versions: connect-mongo 5.1.0, Mongoose 8.24.13, with MongoDB driver 6.22.0 (via connect-mongo) and 6.20.0 (via Mongoose). Security upgrade requires user approval because connect-mongo 6 / Mongoose 9 are major-version changes.
- Built-in policy tests run with Node and add no package dependency. Database-backed HTTP authorization checks remain unverified. MongoDB 6.0.29 was available locally on 2026-12-13; the one-time bootstrap account was subsequently deleted at the user's request.
- Work is maintained on the Git `shivank` branch. PR #1 was merged on 2026-12-13; follow-up work needs a new PR after branch push access is restored. Never push feature work directly to `main`.
