# Shivank — Admin Portal

**Path:** `modules/shivank-admin`  
**Owner:** Shivank  
**Status:** Admin core implementation and independent-review security/validation fixes are on remote `shivank` branch in draft PR #1.

## Implemented

- Shared ERP frontend shell with responsive admin navigation, login, session handling, password change, dashboard, user/role administration, department administration, audit log view, and role-delegation settings.
- Express/Mongoose routes and models for accounts, departments, audit events, and admin settings.
- Account creation with generated login IDs and one-time temporary passwords; first login requires a password change. Account activation/deactivation, reset, role filtering, search, and server-side pagination are supported.
- Department create/update/activate/deactivate, faculty counts, HOD assignment by active HOD login ID, department status filtering, and department-scoped access.
- Dashboard only reports live faculty and department counts and real audit events. Data owned by student, finance, academics, attendance, and examinations remains explicitly unavailable until owner APIs connect.
- Parent-account creation fails closed until a verified guardian/student link integration is available. IT Cell administrator provisioning is kept to the bootstrap process.

## Security and ownership rules

- Backend enforces role and assigned department/class scope, temporary-password gates, CSRF checks, login throttling, secure cookie settings, password hashing, input validation, and audit records for sensitive account/delegation/department changes.
- Admin mutations require session CSRF. Target management must satisfy both the delegation matrix and the actor's department/class scope. A HOD cannot manage peer HOD accounts under the default delegation matrix.
- Password reset/change deletes the target's other session records from Mongo's `sessions` collection by matching the serialized `session.userId`; change-password retains only the current session until it is regenerated.
- Failed login attempts use IP and normalized login ID rate limits; successful requests do not count toward the failed-attempt limit. Admin temporary-password responses are marked no-store.
- A Class Mentor can create/manage student login accounts only for their assigned class. Student profile/admission data stays owned by the Student Portal.
- Admin controls; department workflows stay with their owning modules. No payment gateway or duplicate student records.

## Known integration gaps

- Finance, academic catalog, timetable, attendance, examinations, gate passes, notifications, and cross-module reports have honest placeholder views because their owning APIs/configurations are not present in the repository.
- Student/faculty profile details beyond account identity and assignments require the owning module's data contracts.
- Local build is the available verification; no authorization test framework is installed and no database/API/browser end-to-end checks ran because `MONGODB_URI` is unset and MongoDB is unavailable on PATH.
- Current installed versions: connect-mongo 5.1.0, Mongoose 8.24.13, with MongoDB driver 6.22.0 (via connect-mongo) and 6.20.0 (via Mongoose). Security upgrade requires user approval because connect-mongo 6 / Mongoose 9 are major-version changes.
- No authorization tests were run. Adding a test framework and database-backed authorization cases requires user approval; MongoDB is unavailable locally.
- `F:\ERP` has no Git metadata. Changes are committed to the connected GitHub `shivank` branch and kept in draft PR #1; never push to `main`.
