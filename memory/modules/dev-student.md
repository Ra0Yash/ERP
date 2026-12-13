# Dev — Student Portal

**Path:** `modules/dev-student`  
**Owner:** Dev  
**Status:** Implemented on `dev` branch (API, MongoDB models, synthetic seed script, and React `/student/*` views).

## Implemented components

- **Database models (`modules/dev-student/database/models/`):**
  - `StudentProfile` (`studentprofiles`): canonical student profile keyed by `studentId` and `rollNumber`, linked to `User` and `Department`, with editable contact fields (`phone`, `alternateEmail`, `guardianContactName`, `guardianPhone`, `currentAddress`) and soft-delete metadata (`deletedAt`).
  - `CourseOffering` (`studentcourseofferings`), `StudentEnrollment` (`studentenrollments`), `TimetableSlot` (`studenttimetableslots`), `AttendanceRecord` (`studentattendancerecords`), `StudentAssignment` (`studentassignments`), `AssignmentSubmission` (`studentassignmentsubmissions`), and `StudentAnnouncement` (`studentannouncements`).
- **Backend (`modules/dev-student/backend/src/`):**
  - `middleware/studentAuth.ts`: enforces shared session auth (`requireAuthenticated`), `X-CSRF-Token` on mutating requests (`requireStudentCsrf`), `STUDENT` role assignment, active `StudentProfile`, and strict `actor.studentId` ownership checks (`401`/`403`).
  - `contracts/crossModuleContracts.ts`: read-only TypeScript contract interfaces and adapters (`fetchStudentExamContract`, `fetchStudentFeeContract`) with `registerExamContractProvider` / `registerFinanceContractProvider` hooks and fallback reads from `student_exam_contract_snapshots` / `student_finance_contract_snapshots` (strictly no payment gateway).
  - `routes.ts`: `/api/student` router (`GET /dashboard`, `GET /profile`, `PATCH /profile/contact`, `GET /attendance`, `GET /timetable`, `GET /courses`, `POST /assignments/:assignmentId/submit`, `GET /results`, `GET /fees`).
  - `scripts/seed-dev-student.ts`: synthetic local development seeder (`npm run seed:student`).
- **Frontend (`modules/dev-student/frontend/src/`):**
  - `StudentPortal.tsx`, `api.ts`, `student.css`, `components/AcademicViews.tsx`, `components/ContractViews.tsx` routed under `/student/*` from `apps/web/src/main.tsx`.
- **Shared & core integration:**
  - `shared/auth/backend/sessionAuth.ts` exposes `studentId?: string` on `Actor`.
  - `apps/api/src/server.ts` mounts `/api/student`.
  - `apps/web/src/main.tsx` routes `/student` and `/student/*` to `StudentPortal`.
