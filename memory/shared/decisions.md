# Architecture decisions

## Accepted from the project brief

- Use a modular monolith with one integrated frontend, one integrated backend, and one MongoDB database.
- Keep six modules in the specified paths; Shivank owns both Admin and Parent portals.
- Use a shared login system and backend-enforced role and record-scope authorization.
- Keep parent access read-only initially and restrict it to verified guardian-student links.
- Use synthetic development data; do not implement a payment gateway without approval.
- Main is the integration branch; member work goes through pull requests.

## Pending

- Frontend/backend languages and frameworks.
- Package manager and workspace strategy.
- Authentication/session mechanism and password hashing library.
- MongoDB driver/ODM and schema/migration tooling.
- Route/module registration and API conventions.
- Local database setup and approved Git remote initialization.

## Open policy/workflow questions

- Does IT Cell have full Super Admin authority, or account/system administration only?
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
- The scaffold is being proposed on `shivank` through a PR; it has not been merged.
- Branch names, CODEOWNERS, or instruction files alone do not guarantee filesystem write isolation. Verify hosting capabilities and use real filesystem/tool permissions where required.

No technology selections have been inferred from the empty repository.
