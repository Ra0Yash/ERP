# Admin Portal — Cross-tool context handoff (2026-12-14)

Use this checkpoint when resuming Admin work in Codex, Antigravity, or ChatGPT. Read `AGENTS.md`, `memory/PROJECT_MEMORY.md` once when starting a new session, then this checkpoint and `memory/modules/shivank-admin.md` for Admin tasks. Confirm current Git state and source files before changes.

## Current shipped state

- Admin core is in `main` through PR #1: shared login/session/password-change flow; backend authorization; user/role and department/HOD management; audit log; delegation settings; Admin dashboard.
- Admin follow-up is in `main` through PR #6: bootstrap uses Node's built-in `.env` loader; dashboard shows active student **login accounts** (not official enrollment totals); built-in `node:test` has 10 pure policy checks.
- Dev's Student Portal expansion and conflict resolution are in `main` through PR #7. The `dev`/`main` route merge retained the root login gateway and integrated Admin, Student, and Library portals.
- Saurabh's Library module is in `main` through PR #5.
- Main was verified at `2a9e2bba77b3be789381d33219c121930e9658df` after PR #7 merged. Recheck before relying on that exact head.

## Runtime and verification

- On 2026-12-13, local MongoDB 6.0.29 and the API/web were started. Bootstrap created `ITADMIN01`, refused a duplicate on the second run, and the account was later deleted at the user's request. Local `college_erp` was left with zero user records and no demo/test accounts.
- Verified health, admin login/dashboard, web loading and `/api` proxy, and the Department partial unique index. Full Admin mutation HTTP flows were not completed.
- `npm.cmd run test:admin` passed 10 policy tests. These are unit-level policy checks, not MongoDB/HTTP integration tests.
- `npm.cmd run build` in the isolated Admin worktree failed because workspace dependencies were absent (`Cannot find module 'react' or its corresponding type declarations.`). No dependencies were installed or changed.
- Local `apps/api/.env` is gitignored and contains secrets; never print, copy into memory, or commit its values. The bootstrap account is deleted, so login requires a fresh approved bootstrap run.

## Still pending

- Admin-wide enrolled-student, attendance, course/timetable, fee, and exam summaries require authorized aggregate APIs from their owning modules. Student-facing routes are not a substitute for college-wide Admin aggregates.
- Parent Portal, Finance Portal, and Examination Portal feature implementations remain incomplete on `main`.
- Admin gate-pass monitoring/approval, notification delivery/provider setup, and cross-module reports remain integration work.
- Full authenticated API authorization smoke tests remain unverified. Any new dependency/version change requires user approval and Windows 10/Node compatibility checks; keep the single root lockfile.

## Collaboration state

- Admin work belongs on branch `shivank`; use PRs into `main`, never push feature work directly to `main`.
- PRs #1 and #6 are merged. PR #7 is Dev's Student Portal update and is merged. Check GitHub before creating or updating a future PR.
