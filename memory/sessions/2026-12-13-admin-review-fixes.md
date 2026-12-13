
### 2026-12-13 — Independent Admin review fixes

- Read the project rulebook, project memory, Admin module memory, and shared security rules before editing. `F:\ERP` has no local `.git` metadata; remote GitHub feature branch is `shivank`, PR #1 remains draft.
- Applied review fixes for admin CSRF, shared temporary-password access gate, delegation-aware account management, user input and pagination validation, temporary credential no-store headers, session invalidation, dual failed-login throttles, placeholder session secret rejection, and reset rollback state.
- Updated `AGENTS.md` to explicitly avoid rereading full project memory for every task within one active session.
- Updated API, schema, architecture, Admin module docs and this session checkpoint to match implementation.
- User explicitly requires approval before dependency changes and before adding a test framework; neither was changed/added. Dependency proposal is pending.
- MongoDB is not installed/on PATH and `MONGODB_URI` is unset; database-backed authorization tests cannot be run here.
