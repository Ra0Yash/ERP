# College ERP

Planning foundation for a single-application College ERP using a modular monolith architecture.

## Project status

This repository contains the proposed module and documentation layout. Technology choices, app setup, dependencies, database configuration, and feature implementation are pending separate decisions. See [the architecture plan](docs/ARCHITECTURE_PLAN.md).

## Team module ownership

| Owner | Module | Path |
|---|---|---|
| Shivank | Admin Portal | `modules/shivank-admin` |
| Shivank | Parent Portal | `modules/shivank-parent` |
| Nistha | Examination Portal | `modules/nishta-exam` |
| Dev | Student Portal | `modules/dev-student` |
| Saurabh | Library Portal | `modules/saurabh-library` |
| Yash | Finance Portal | `modules/yash-finance` |

The Parent Portal is owned by Shivank and does not add a team member.

## Architecture guardrails

- One integrated web application and one integrated API application.
- One MongoDB database, named `college_erp`, once database implementation is approved.
- Shared authentication and backend-enforced authorization.
- Module ownership is organizational; it does not replace server-side access checks.
- Use synthetic data during development. Never commit credentials or secrets.
- Do not connect coding agents to production databases.
- Do not implement a payment gateway without explicit approval.
