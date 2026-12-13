# Shivank — Parent Portal

**Path:** `modules/shivank-parent`  
**Owner:** Shivank (not a sixth team member)  
**Status:** Implemented (MongoDB models, backend policy/service/controller/routes, synthetic seed script, React `/parent` views, and unit policy tests).

## Implemented components

- **Database models (`modules/shivank-parent/database/models/`):**
  - `ParentProfile` (`parentprofiles`): guardian profile keyed by `parentProfileId` and linked `userId`, with contact details, preferred contact method, active/inactive status, and soft-delete fields.
  - `GuardianStudentLink` (`guardianstudentlinks`): supports multiple guardians per student and multiple children per guardian with `relationship`, `isPrimaryGuardian`, `verificationStatus` (`pending | verified | rejected | revoked`), `verificationMethod`, `verifiedBy`/`verifiedAt`, strict `accessMode: 'read_only'`, per-scope visibility flags (`academics`, `attendance`, `results`, `fees`, `notifications`, `library`), partial unique active index on `{ parentProfileId, studentId }`, and soft-delete fields.
  - `ParentNotification` (`parentnotifications`): targeted guardian or child-scoped alerts with `acknowledgedByParentIds` read tracking.
- **Backend (`modules/shivank-parent/backend/src/`):**
  - `policy.ts`: pure authorization, CSRF, read-only method guard, department/class guardian-link management scope, and verified-child/scope resolution functions.
  - `validators.ts`: strict Zod validation schemas for parent provisioning, additional guardian links, verification updates, scope toggles, and query filters.
  - `middleware/parentAuth.ts`: `requireParentCsrf`, `enforceReadOnlyParentAccess`, `requireParentAccess`, `requireAuthorizedChild(scope)`, and `requireGuardianManager`.
  - `services/parentService.ts` & `controllers/parentController.ts`:
    - Read-only parent views reading canonical `StudentProfile`, `AttendanceRecord`, `CourseOffering`, `StudentEnrollment`, `StudentAssignment`, `AssignmentSubmission`, `TimetableSlot`, `StudentAnnouncement`, and `dev-student` cross-module contracts (`fetchStudentExamContract`, `fetchStudentFeeContract`, `fetchStudentLibraryContract`) without duplicating student records.
    - Staff guardian-link management (list scoped links/candidates, provision new `PARENT` `User` + `ParentProfile` + `GuardianStudentLink` with one-time temporary password and `AuditLog`, link existing guardian to additional child or co-guardian, verify/reject/revoke links, toggle read-only scopes).
  - `routes.ts`: mounted at `/api/parent`.
  - `scripts/seed-shivank-parent.ts`: synthetic local development seeder (`npm run seed:parent`).
- **Frontend (`modules/shivank-parent/frontend/src/`):**
  - `ParentPortal.tsx`, `parentApi.ts`, `parent.css`, `components/ParentViews.tsx`, and `components/GuardianLinkManager.tsx` mounted at `/parent`.
  - Includes multi-child switcher, read-only badge, Overview, Attendance (semester/month/year), Academic Progress, Published Results (`nishta-exam` contract), Fee Status (`yash-finance` contract), Library Summary, Notifications with read-acknowledge, Guardian Links view, and Staff Guardian Verification Desk.
- **Shared integration & tests:**
  - `shared/auth/backend/sessionAuth.ts` exposes `parentProfileId?: string` on `Actor`.
  - `apps/api/src/server.ts` mounts `/api/parent`, `apps/web/src/main.tsx` + `apps/web/src/App.tsx` route `/parent` and `PARENT`-only sessions.
  - `modules/shivank-parent/backend/test/parentPolicy.test.mjs` (`npm run test:parent`).
