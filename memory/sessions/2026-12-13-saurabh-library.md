# Session — 2026-12-13 (Saurabh Library)

## Goal

Implement the full Department-Scoped Library System in `modules/saurabh-library` using the existing CampusOS stack and server-side authentication/authorization.

## Work completed

- Created `modules/saurabh-library/package.json` and Mongoose models (`DepartmentLibrarian`, `LibraryBook`, `BookIssue`, `BookRequest`, `ClassCourseMapping`, `OnlineResource`, `LibraryPolicy`, `ResourceBookmark`, `LibraryAlert`).
- Implemented Zod validators, helpers (`libraryHelpers.ts`), business services (`libraryService.ts`, `onlineResourceService.ts`, `advancedLibraryService.ts`), controllers, and Express router (`/api/library`) with `requireAuthenticated`, `mustChangePassword` gate, `csrfMatches`, department-librarian scope enforcement, atomic copy updates, ₹5/day overdue fine calculation with grace days/holidays, No-Dues clearance, FIFO waitlist notifications, CSV bulk import/defaulters export, bookmarks/view tracking, and In-App alerts (with honest `provider_not_configured` status for SMS/WhatsApp per project rules).
- Built `LibraryPortal.tsx`, `LibrarianDeskViews.tsx`, `OnlineResourceViews.tsx`, `LibraryExtrasViews.tsx`, and `libraryApi.ts`.
- Wired `modules/saurabh-library` into `package.json` workspaces, `apps/api/tsconfig.json`, `apps/web/tsconfig.json`, `apps/api/src/server.ts`, and `apps/web/src/App.tsx` + `apps/web/src/main.tsx`.

## Files changed

- `modules/saurabh-library/package.json`
- `modules/saurabh-library/database/models/{DepartmentLibrarian,LibraryBook,BookIssue,BookRequest}.ts`
- `modules/saurabh-library/backend/src/{validators,libraryService,controllers,routes}.ts`
- `modules/saurabh-library/frontend/src/{libraryApi,LibrarianDeskViews,LibraryPortal}.tsx`
- `package.json`, `apps/api/tsconfig.json`, `apps/web/tsconfig.json`, `apps/api/src/server.ts`, `apps/web/src/App.tsx`, `apps/web/src/main.tsx`
- `memory/modules/saurabh-library.md`, `memory/PROJECT_MEMORY.md`

## Decisions made

- Department librarian appointments are restricted to `IT_CELL_ADMIN`, `PRINCIPAL` (college-wide), and `DEAN` (own department), targeting active `FACULTY` in that department.
- Cross-department borrowing is enabled for eligible college members while department book/circulation control stays restricted to each department's appointed Faculty Librarian.
- Overdue fine is calculated server-side at ₹5/day after due date with offline settlement/waiver tracking (no payment gateway).

## API or schema changes

- Added `/api/library/*` endpoints (including `/resources`, `/resources/:id/bookmark`, `/resources/:id/open`, `/mappings/courses`, `/clearance`, `/my/alerts`, `/manage/policy`, `/manage/clearance`, `/manage/books/bulk`, `/manage/mappings/bulk`, `/manage/defaulters/export`, `/manage/issues/:id/remind`, `/manage/alerts`) and collections `departmentlibrarians`, `librarybooks`, `bookissues`, `bookrequests`, `classcoursemappings`, `onlineresources`, `librarypolicies`, `resourcebookmarks`, `libraryalerts`.

## Security considerations

- Enforced backend session auth, temporary password gate, CSRF validation on all mutating routes, Zod validation, regex escaping, soft deletes, atomic copy count updates, and `PARENT` fail-closed exclusion.

## Tests or checks

- `npm.cmd run build` passed (`college-erp-web` `tsc --noEmit && vite build` and `college-erp-api` `tsc -p tsconfig.json`).
- Verified `computeOverdueMetrics` fine calculation (0 days/₹0 on time; 3 days/₹15 when 3 days overdue) via `tsx`.
- MongoDB/runtime API/browser E2E flows remain unverified because MongoDB is unavailable locally.

## Open questions / next steps

- Connect local MongoDB (`MONGODB_URI`) and run end-to-end API/browser verification across Admin/Dean, Faculty Librarian, and Student roles.
- Publish changes on the `saurabh` branch and open PR to `main`.
