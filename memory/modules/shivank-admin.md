# Shivank — Admin Portal

**Path:** `modules/shivank-admin`  
**Owner:** Shivank  
**Status:** Admin foundation implemented locally; remote branch/PR handoff remains pending.

## Implemented

- Shared ERP frontend shell with responsive admin navigation, login, session handling, password change, dashboard, user/role administration, department administration, audit log view, and role-delegation settings.
- Express/Mongoose routes and models for accounts, departments, audit events, and admin settings.
- Account creation with generated login IDs and one-time temporary passwords; first login requires a password change. Account activation/deactivation, reset, role filtering, search, and server-side pagination are supported.
- Department create/update/activate/deactivate, faculty counts, HOD assignment by active HOD login ID, department status filtering, and department-scoped access.
- Dashboard only reports live faculty and department counts and real audit events. Data owned by student, finance, academics, attendance, and examinations remains explicitly unavailable until owner APIs connect.
- Parent-account creation fails closed until a verified guardian/student link integration is available. IT Cell administrator provisioning is kept to the bootstrap process.

## Security and ownership rules

- Backend enforces role and assigned department/class scope, temporary-password gates, CSRF checks, login throttling, secure cookie settings, password hashing, input validation, and audit records for sensitive account/delegation/department changes.
- A Class Mentor can create/manage student login accounts only for their assigned class. Student profile/admission data stays owned by the Student Portal.
- Admin controls; department workflows stay with their owning modules. No payment gateway or duplicate student records.

## Known integration gaps

- Finance, academic catalog, timetable, attendance, examinations, gate passes, notifications, and cross-module reports have honest placeholder views because their owning APIs/configurations are not present in the repository.
- Student/faculty profile details beyond account identity and assignments require the owning module's data contracts.
- Local build passes. Runtime/API/browser checks require a MongoDB service and local environment configuration; neither was present at the last check.
- `F:\ERP` currently has no Git metadata. Publish implementation through the connected GitHub feature branch and existing draft PR; do not push to `main`.
