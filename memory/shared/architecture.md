# Shared architecture

## Target

The College ERP is a modular monolith: one integrated frontend (`apps/web`), one integrated API (`apps/api`), and one MongoDB database (`college_erp`). Feature code is organized by ownership under `modules/`; shared runtime capabilities are under `shared/`.

## Integration boundaries

- Modules own their frontend features, backend feature logic, and database-related definitions.
- Integrated apps compose/register module routes, screens, and services.
- Shared authentication and authorization are common to every portal.
- Cross-module references use stable student IDs. Student canonical profile data has one owner and is not duplicated.

## Unresolved

No language or framework is verified. Decide frameworks, module registration, API conventions, and MongoDB schema/versioning approach before adding runtime code. See `docs/ARCHITECTURE_PLAN.md`.
