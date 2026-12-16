# Architecture decisions

## Accepted from the project brief

- Use a modular monolith with one integrated frontend, one integrated backend, and one MongoDB database.
- Keep six modules in the specified paths; Shivank owns both Admin and Parent portals.
- Use a shared login system and backend-enforced role and record-scope authorization.
- Keep parent access read-only initially and restrict it to verified guardian-student links.
- Use synthetic development data; do not implement a payment gateway without approval.
- Main is the integration branch; member work goes through pull requests.

## Pending

- No remaining stack decisions needed for the current implementation. See Accepted implementation choices below.
- Direct cross-portal Admin (`IT_CELL_ADMIN`) login/access is now accepted policy (2026-12-16); portal modules whose guards still block `IT_CELL_ADMIN` (such as `modules/dev-student`) must be updated to allow direct `IT_CELL_ADMIN` entry/inspection.

## Accepted implementation choices (2026-12-13)

- React + TypeScript + Vite frontend, Node.js + TypeScript + Express API, MongoDB + Mongoose persistence, and npm workspaces.
- Shared API authentication uses server-side Mongo sessions, HttpOnly/SameSite cookies, CSRF tokens, bcryptjs password hashing, and login throttling.
- Admin credentials are provisioned via a one-time bootstrap script and environment variables; do not commit credential values.
- Admin user records are login/authorization records. Canonical Student and other owning-module profiles are not duplicated.
- Cross-module metrics and workflows remain unconnected until owning modules define APIs; show unavailable status instead of fabricated data.
- Local workspace `F:\ERP` is not a Git checkout. Use the existing `shivank` branch / draft PR #1 through GitHub connector for collaboration, not a direct push to `main`.
- Windows 10 is a supported developer platform. Dependency proposals must be checked against Windows 10 and the project's Node.js runtime, including native binaries/install scripts; if support is unverified, ask before adopting the package.
- The repository root `package-lock.json` is the shared dependency resolution for every team member. Avoid per-module lockfiles and conflicting versions of a package used by multiple workspaces; review resolved versions with `npm ls`. Dependency/version changes require user approval and must update the owning manifest(s) and root lockfile together.
- Keep reviewable work continuously visible: commit and push each meaningful logical chunk promptly, keeping the feature PR current for Claude and team review rather than waiting until session end. At session end, ensure every agent-authored change has been synced to the authorized remote feature/module branch. Inspect the remote first, stage only task-owned files, avoid force-pushes, verify the resulting head, and report commit hashes and PR. Never push feature work directly to `main`; if Git/remote access is unavailable, report that work is not synced.

## Accepted UI/UX Design System (2026-12-14)

- **Swiss Academic Design System:** All six ERP portals must follow one shared visual identity inspired by Swiss International Typographic Style (`docs/UI_DESIGN_SYSTEM.md` and `AGENTS.md`).
- **Core tokens:** Warm paper `#F6F5F0`, Ink black `#171717`, Academic red `#B83232` (sparingly for primary actions/active indicators/emphasis), Grid grey `#D9D8D2`, White `#FFFFFF`; `Inter` / `IBM Plex Sans` with `tabular-nums`.
- **Shared application shell & primitives:** Extract reusable `PortalShell` (fixed left nav + sticky topbar with integrated portal switcher) and UI primitives under `shared/components/` with centralized CSS tokens in `apps/web/src/styles.css`.
- **Reference rollout:** Build `modules/shivank-admin` as the reference implementation first, review desktop/mobile layouts, then roll out to `dev-student`, `saurabh-library`, `shivank-parent`, `nishta-exam`, and `yash-finance`. No new UI dependencies without approval; no backend/DB edits during UI refactors.

## Accepted Cross-Portal Admin Policy (2026-12-16)

- **Direct cross-portal Admin login:** `IT_CELL_ADMIN` may log directly into and access any ERP portal (`/admin`, `/student`, `/library`, `/parent`, and upcoming `/exam`, `/finance`) through the common institutional login/session without requiring a `STUDENT`, `PARENT`, or departmental role assignment.
- Backend route middleware across all modules must honor `IT_CELL_ADMIN` server-side instead of returning `403` role-rejection, while non-admin accounts remain strictly bound to their assigned role, department, class, and verified links.

## Open policy/workflow questions

- `IT_CELL_ADMIN` holds cross-portal Super Admin entry authority across all ERP portals; granular per-action audit/read-only boundaries inside non-admin portals remain module-configurable.
- What is the role delegation matrix, including department/class scope?
- Are Dean and HOD parallel roles or part of a strict reporting chain at this college?
- May a Class Mentor create accounts only for already-admitted students, or also create student/admission records?
- What process verifies parent/guardian identity and activates parent accounts?
- Can the team's GitHub plan and repository setup enforce the desired branch/module write isolation?
- What local OS, developer commands, and agent setup should the team document?

The master brief requires Class Mentors to create student login accounts for their assigned class. Whether that includes creating the underlying student/admission record remains open.

## Repository status

- Verified repository: `shivanklabs/ERP` (private), default branch `main`.
- It was empty (no branches/commits). Bootstrap README commit `e92a7db732aa7c75cd7bc8f147dcb7ceca448a82` initializes `main`.
- The 43-file scaffold is on `shivank` at `c109aedfaa3ba974555d5445b5b2b3fb90424a0f`; draft PR #1 to `main` is open and unmerged.
- Branch names, CODEOWNERS, or instruction files alone do not guarantee filesystem write isolation. Verify hosting capabilities and use real filesystem/tool permissions where required.

No technology selections have been inferred from the empty repository.
