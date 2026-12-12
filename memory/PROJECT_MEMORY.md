# College ERP project memory

## Mission

Build a secure College ERP as one integrated modular monolith for students, faculty, administration, parents, library, and finance workflows.

## Current status

- Planning and architecture phase.
- Initial inspection found `F:\ERP` empty and without Git metadata. Latest recheck confirms it is still not a Git repository.
- The proposed directory scaffold and architecture plan have been created with the user's approval; the folders contain planning notes/placeholders only.
- No framework, package manager, dependency, database driver, API, or feature implementation has been selected or added.
- Repository `https://github.com/shivanklabs/ERP.git` is verified private; default branch is `main` and the connected account has admin/push access. The repo was empty with no branches. Initial bootstrap README commit: `e92a7db732aa7c75cd7bc8f147dcb7ceca448a82`.
- The scaffold is on `shivank`. Draft PR [#1](https://github.com/shivanklabs/ERP/pull/1) to `main` is open and unmerged.
- GitHub branches created: `main`, `shivank`, `nistha`, `dev`, `saurabh`, and `yash`. The four member branches were created from the scaffold head so all team folders are present. All currently report `protected: false`.
- The local `F:\ERP` folder still has no `.git` metadata.

## Team ownership

- Shivank: `modules/shivank-admin`, `modules/shivank-parent`, core architecture and integration.
- Nistha: `modules/nishta-exam`.
- Dev: `modules/dev-student`.
- Saurabh: `modules/saurabh-library`.
- Yash: `modules/yash-finance`.

Parent Portal is owned by Shivank; there are five team members.

## Agreed requirements from the master brief

- One integrated frontend, one integrated backend, and one MongoDB database (`college_erp`).
- A common login system; backend authorization by role and assigned scope.
- Verified guardian-student links and initially read-only parent access.
- Class Mentors may create and manage student accounts only in their assigned class unless explicitly delegated.
- Use synthetic data, secure password hashing, and audit sensitive account operations.
- Soft-delete by default; keep schemas and migrations version-controlled.
- Local-first development; do not expose the development machine publicly.
- Do not implement an actual payment gateway without approval.

## Pending decisions

See `docs/ARCHITECTURE_PLAN.md` and `memory/shared/decisions.md`. Do not infer a technology stack from an empty repository. Additional unresolved role and workflow questions from the portable context are recorded in `memory/shared/decisions.md`.

## Collaboration preferences and safeguards

- Explanations should use Hinglish in Roman script when practical, be direct, and name changed files.
- Read `memory/PROJECT_MEMORY.md` once at a new session start or when prior context is missing. During an active session, do not reread all project memory for each task; consult the latest session checkpoint and only the relevant module/shared memory when the next step or context is unclear. See root `AGENTS.md`.
- Inspect actual files and Git status before edits; distinguish confirmed state from proposals.
- Keep changes small. Ask before unapproved refactors, renames, deletions, dependency/configuration changes, or migrations.
- Team/module guidance is not filesystem security. Do not claim strict write isolation, branch protections, or AI permission enforcement unless actually configured and verified.
- Local development is the initial target. Production/staging planning can wait, while avoiding unsafe foundations.

## Session log

### 2026-12-13

- Inspected the empty workspace and confirmed there was no Git repository or existing code.
- Created the planning scaffold and baseline documentation after the user authorized creation.
- No dependencies were installed and no application code was generated.
- Read the portable project memory; reconciled it with the actual current workspace and preserved its unresolved decisions and collaboration rules.
- Confirmed GitHub connector access after installation. Verified the private repository was empty, initialized `main` with a README bootstrap commit, pushed the complete planning scaffold to `shivank`, and opened draft PR #1. No feature implementation was added and the PR was not merged.
- Created missing module-owner branches `nistha`, `dev`, `saurabh`, and `yash` from the scaffold branch. Verified all six expected branch refs; none is protected yet.

