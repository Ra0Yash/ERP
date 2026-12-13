# Saurabh — Library Portal

**Path:** `modules/saurabh-library`  
**Owner:** Saurabh  
**Status:** Phase 1 Library Portal implemented locally; web and API production builds pass (`npm.cmd run build`). Runtime API/MongoDB E2E checks remain pending local MongoDB setup.

## Implemented

- **Database models (`modules/saurabh-library/database/models/`):**
  - `DepartmentLibrarian`: One active appointed `FACULTY` librarian per department (`unique` partial index on `departmentId`), soft-delete fields.
  - `LibraryBook`: Department-scoped book catalog (`accessionCode`, `isbn`, `title`, `author`, `category`, `publisher`, `edition`, `shelfCode`, `totalCopies`, `availableCopies`, `status`), soft-delete metadata.
  - `BookIssue`: Issue/return/lost circulation ledger with `issueCode`, `borrowerUserId`, `borrowerLoginId`, optional stable `borrowerStudentId` reference, `borrowerDepartmentId`, `issuedAt`, `dueAt`, `returnedAt`, `renewCount`, `fineRatePerDay` (`5`), `overdueDays`, `fineAmount`, `fineStatus` (`none` | `pending` | `paid_offline` | `waived`), soft-delete metadata.
  - `BookRequest`: Cross-department borrow and out-of-stock FIFO `waitlist` queue (`pending` | `fulfilled` | `rejected` | `cancelled`, `notifiedAt`).
  - `ClassCourseMapping`: Department-scoped `classId -> courseCode/courseName/semester` mapping for student course inference.
  - `OnlineResource`: Digital books, PDF notes, lab manuals, question banks, and reference links (`http://` / `https://` validated) with `visibilityScope` (`targeted` | `department` | `all_college`), `targetDepartmentIds`, `targetClassIds`, `targetCourseCodes`, `semester`, `viewCount`, `lastViewedAt`, soft-delete metadata.
  - `LibraryPolicy`: Per-department configurable role limits (`studentMaxIssues`, `facultyMaxIssues`, `staffMaxIssues`), `defaultLoanDays`, `fineRatePerDay`, `graceDays`, and `holidayDates`.
  - `ResourceBookmark`: Student/member bookmarks on online resources.
  - `LibraryAlert`: Automatic due-soon/overdue/waitlist-available and manual reminder alerts (`in_app` delivered live; `sms` and `whatsapp` recorded honestly as `provider_not_configured` until an approved provider exists per project rules).
- **Backend (`modules/saurabh-library/backend/src/`):**
  - Strict separation across `validators.ts`, `libraryHelpers.ts`, `libraryService.ts`, `onlineResourceService.ts`, `advancedLibraryService.ts`, `controllers.ts`, and `routes.ts`, mounted at `/api/library` in `apps/api/src/server.ts`.
  - Uses shared session auth (`requireAuthenticated`), `mustChangePassword` gate, CSRF validation on mutations (`csrfMatches`), Zod input validation, atomic `availableCopies` updates, and `AuditLog` entries.
  - **Hierarchy & Scope:** Only `IT_CELL_ADMIN`, `PRINCIPAL`, or a scoped `DEAN` can appoint/remove a department's Faculty Librarian (target must be an active `FACULTY` in that `departmentId`). Only that department's appointed Faculty Librarian can add/edit/soft-delete books, import CSV books/mappings, export defaulters CSV, configure department policy/holidays, check borrower No-Dues clearance, issue/return/renew/mark-lost, handle borrow/waitlist requests, send reminders, or settle/waive fines offline for that department.
  - **Cross-department borrowing:** Eligible college members (`STUDENT`, `FACULTY`, `STAFF`, etc.; excluding `PARENT` fail-closed) can browse/search the catalog across all active departments, place borrow or waitlist requests, view their own issued books/fines/alerts/No-Dues clearance, and bookmark/open targeted online resources.
  - **Due date & ₹5/day fine:** Default 14-day loan (1–30 days configurable), live UTC-day overdue calculation at ₹5/day respecting department `graceDays` and `holidayDates`, finalized on return/lost with offline settlement/waiver tracking (no payment gateway).
- **Frontend (`modules/saurabh-library/frontend/src/`):**
  - `libraryApi.ts`, `LibrarianDeskViews.tsx`, `OnlineResourceViews.tsx`, `LibraryExtrasViews.tsx`, and `LibraryPortal.tsx` integrated via `apps/web/src/App.tsx` alongside `AdminPortal` using shared session auth and `CampusOS` styling.

## Known gaps / next steps

- MongoDB is not configured locally in `F:\ERP`, so live database queries and browser E2E flows remain unverified until `MONGODB_URI` is provided.
- `F:\ERP` has no `.git` metadata; publish work via Saurabh's `saurabh` branch PR into `main`.
