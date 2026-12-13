# ERP agent working rules

## Project memory reading

- At the start of a new session, or when prior context is missing, read `memory/PROJECT_MEMORY.md` once.
- During an active session, use the conversation and latest verified project state. Do not reread the full project memory just because a new task arrives.
- If context or the next action is unclear, check the newest `memory/sessions/` checkpoint first, then only the relevant module/shared memory. Read the full project memory again only when broader context is needed.
- Before editing, inspect the target files and the actual Git state. Do not treat memory as proof that a planned feature exists.
- Update project memory for significant decisions, features, API/schema changes, architecture changes, and meaningful session checkpoints.

## Project safeguards

- Respect module ownership and use pull requests into `main`; do not push feature work directly to `main`.
- Do not install dependencies or change app/database configuration without approval.
- Keep changes small; do not make unapproved destructive changes, refactors, renames, or deletions.
- Enforce authorization in backend code when implementing features. Use synthetic data and never commit credentials or real student data.
