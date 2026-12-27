# Architecture and implementation plan

## Inspection baseline

At initial inspection, `F:\ERP` contained no project files and was not a Git repository. No language, framework, package manager, database driver, routes, or existing implementation could be verified. The structure created from this plan is therefore a clean planning scaffold, not an adaptation of existing application code.

## Target architecture

Use a modular monolith: one integrated frontend under `apps/web`, one integrated backend under `apps/api`, and one MongoDB database (`college_erp`). Each team module owns its feature frontend, backend, and database-related definitions, while runtime integration remains in the shared applications. Shared identity, authorization, UI primitives, types, validation, and utilities belong under `shared/`.

Module layout:

| Owner | Module path |
|---|---|
| Shivank | `modules/shivank-admin` |
| Shivank | `modules/shivank-parent` |
| Nistha | `modules/nishta-exam` |
| Dev | `modules/dev-student` |
| Saurabh | `modules/saurabh-library` |
| Yash | `modules/yash-finance` |

Each module contains `frontend/`, `backend/`, and `database/`. The Parent Portal remains part of Shivank's ownership.

## Initial repository structure

```text
apps/
  web/
  api/
modules/
  shivank-admin/{frontend,backend,database}/
  shivank-parent/{frontend,backend,database}/
  nishta-exam/{frontend,backend,database}/
  dev-student/{frontend,backend,database}/
  saurabh-library/{frontend,backend,database}/
  yash-finance/{frontend,backend,database}/
shared/{auth,authorization,components,constants,utils,validators,types}/
memory/{shared,modules,sessions}/
docs/
tests/
tools/
```

## Decisions still needed

The repository has no verified stack. Before app code is scaffolded, the team should decide:

1. Frontend framework, language, build tooling, and package manager.
2. Backend framework, language, API style, and validation conventions.
3. MongoDB driver/ODM, migration or schema versioning approach, and local development setup.
4. Authentication/session strategy, credential reset flow, and password hashing approach.
5. How modules register routes, services, UI navigation, and database definitions with the integrated apps.
6. API error format, versioning policy, shared types, and test boundaries.
7. Branch creation and PR protection for `main` and the five member branches.

No dependencies, app configuration, or database configuration have been selected or added.

## Security and ownership requirements

- All authorization decisions are enforced by backend APIs, including record-level, department, and class scope.
- **Direct cross-portal Admin (`IT_CELL_ADMIN`) access:** `IT_CELL_ADMIN` can log directly into and access any ERP portal (`/admin`, `/student`, `/library`, `/parent`, `/exam`, `/finance`) through the shared institutional login/session without needing a separate student or parent role; portal backends enforce this authority server-side while keeping non-admin users strictly scoped and auditing sensitive actions.
- A user cannot grant a role above their authority or grant themselves permissions.
- Class Mentors can manage student accounts only for their assigned class unless separately delegated.
- Account creation, role changes, resets, and deactivation must produce audit records.
- Parents can read only data for verified linked children; parent access starts read-only.
- Cross-module records reference stable student IDs; canonical student profiles are not copied into other modules.
- Normal deletion is soft deletion with restoration metadata; permanent deletion requires an approved audited process.
- Payments require server-side verification, signed webhooks, idempotency, reconciliation, and refund tracking when implemented. No gateway is included in this scaffold.

## Phased implementation plan

1. **Agree on foundations:** Resolve the decisions above and record them in `memory/shared/decisions.md`.
2. **Establish Git workflow:** The verified private remote is initialized with a README bootstrap commit on `main`; publish the scaffold on `shivank` and integrate through a pull request. Do not push feature work directly to `main`.
3. **Scaffold the integrated apps:** Add only the approved stack and dependency/configuration files; wire module registration points.
4. **Build shared foundations:** Implement common login, backend authorization, audit events, shared contracts, and synthetic development data.
5. **Deliver modules incrementally:** Implement module-owned flows within the assigned folders and integrate through agreed APIs.
6. **Integrate and review:** Verify role and scope boundaries, parent-child links, cross-module references, and end-to-end workflows.
7. **Plan operations:** Document local setup first; plan staging, production, and payment integration separately.

## Current state

Only the directory scaffold and project planning documents exist. No ERP feature, authentication, API, database schema, migration, or payment integration is implemented.
