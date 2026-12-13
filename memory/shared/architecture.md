# Shared architecture

## Current implementation

The College ERP uses a modular monolith: integrated frontend `apps/web` (React + TypeScript + Vite), API `apps/api` (Node.js + TypeScript + Express), and one MongoDB connection via Mongoose. npm workspaces include both apps, `modules/shivank-admin`, and `shared/auth`.

Feature code and Mongoose models stay in their owning `modules/` folders; integrated apps compose module routes/screens. Shared session authentication and authorization middleware live in `shared/auth/backend/sessionAuth.ts`. Admin routes are mounted at `/api/admin`; common authentication routes at `/api/auth`.

## Authentication/security flow

- Server-side Express sessions are persisted through connect-mongo; cookies are HttpOnly, SameSite strict and secure in production.
- Mutating requests require the per-session CSRF token (admin router-level validation and auth-route checks). Shared auth checks active users and enforces the temporary-password gate, allowing only auth change-password/me/logout while the gate is active.
- Authentication uses bcryptjs and failed login attempts are throttled by IP and normalized login ID. Password reset deletes the target user's persisted session rows; password change deletes other session rows by matching the JSON-serialized `session.userId` field in Mongo's `sessions` collection, then regenerates the current session.
- Admin authorization checks role delegation plus department/class scope in backend handlers. User/student profile data remains owner-module controlled.

## Integration boundaries and verification

- Stable student IDs are references only; canonical student profile data has one owner.
- Finance, course catalog, timetable, attendance, examination, parent-link, gate-pass and notification APIs are not integrated; corresponding admin summaries remain clearly unavailable.
- The current local build can verify TypeScript and frontend bundling. No authorization test framework is configured. Database/API browser flows remain unverified until MongoDB and local environment variables are available.
- Workspace `F:\ERP` has no Git metadata. Feature commits are made to the remote `shivank` branch via the connected GitHub API and remain in draft PR #1; never update `main` directly.
