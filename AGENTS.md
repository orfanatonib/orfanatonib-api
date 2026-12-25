# Repository Instructions — Orfanato NIB Backend

## Scope

These instructions apply to the entire `orfanatonib-api` repository.

## Mandatory Source of Truth

Before modifying any source, test, configuration, database, or documentation file, read and comply with:

- [`docs/ORFANATO_BACKEND_BEST_PRACTICES.md`](docs/ORFANATO_BACKEND_BEST_PRACTICES.md)
- [`AI_DATABASE_CHANGE_REQUIREMENTS.md`](AI_DATABASE_CHANGE_REQUIREMENTS.md) for every database, entity, relation, index, or schema change.
- [`docs/ERROR_HANDLING_GUIDE.md`](docs/ERROR_HANDLING_GUIDE.md) when behavior can fail through HTTP.
- [`docs/deploy/README.md`](docs/deploy/README.md) for any deploy, migration rollout, Dockerfile, CI workflow, or production env change. Never deploy without explicit owner approval.

The backend best-practices document is the canonical detailed guide. This file is the always-loaded entrypoint and does not replace it.

## Repository Context

- Application: Orfanato NIB API.
- Stack: NestJS 11, TypeScript, TypeORM, MySQL, class-validator/class-transformer, JWT/Passport, Jest, and Supertest.
- Frontend consumer: sibling repository `../orfanatonib-app`.
- User-facing messages: Portuguese. Engineering documentation and code identifiers: English.

## Non-Negotiable Rules

1. Controllers contain HTTP concerns and delegate use cases. They must not access TypeORM, implement business rules, or call third-party APIs directly.
2. Services own business rules and orchestration. Services MUST NEVER manipulate the database or call TypeORM directly — they MUST ALWAYS delegate database access and persistence to repositories. A service in module A MUST NEVER inject or call a repository from module B; cross-module interaction MUST ALWAYS be performed by calling module B's service contract. When creating or editing any module, services MUST ALWAYS be split into separate operation-focused files: `create`, `get`, `update`, and `delete`. Repositories own database access. Providers own AWS, Twilio, Google, email, and other external integrations.
3. Every endpoint and operation MUST define explicit input DTOs (request body/query/params) and explicit output DTOs (response DTOs) for everything. Do not bind requests directly to entities or expose raw, unrestricted entities.
4. NEVER use `any` under any circumstances. Use explicit types for everything and narrow `unknown` at boundaries. ALWAYS use domain enums for roles, statuses, weekdays, categories, attendance values, shelter/team scope, and finite sets (never magic strings).
5. ALWAYS create dedicated files for `types` (`types.ts` or DTO files) and `constants` (`constants.ts`) — never declare types, interfaces, magic numbers, or config constants inline inside controllers, services, repositories, or providers.
6. ALWAYS create dedicated `utils` / helper files for reusable pure domain logic, formatters, and data transformations instead of duplicating logic inline inside controllers, services, or repositories.
7. Enforce authentication, role, shelter/team scope, ownership, and feature flags consistently across list, detail, mutation, statistics, and export endpoints.
8. Use established application exceptions and the global `{ success: false, error: ... }` envelope (`docs/ERROR_HANDLING_GUIDE.md`). Preserve specific error codes.
9. Multi-write operations require a transaction, and every write inside it must use the same transactional `EntityManager`.
10. Every schema migration MUST be generated automatically by the official TypeORM CLI/core through `migration:generate`, using the repository `DataSource` and the entity/schema diff. Never use `migration:create`, create or edit a migration manually, or use `synchronize` as the deployment mechanism. If generated output is wrong, fix the entities or `DataSource` and regenerate it.
11. Every e-mail notification MUST sit behind its own feature flag — one flag per notification type, never shared with the flag of the feature that originates it, and never absent. **Any new feature that needs to notify someone by e-mail MUST create the notification AND its flag in the same delivery** (never ship the e-mail first and the flag later). A new e-mail requires, together: a value in `EmailTemplateKey` (`src/communication/notification/enums/email-template-key.enum.ts`), its template in the registry (`src/communication/notification/templates/`) plus a preview sample, the flag `email_<type>` (the key is derived from the template key by `emailFeatureFlagKey()`) seeded in `DEFAULT_FEATURE_FLAGS` (`src/core/feature-flags/constants.ts`) as `enabled: true` with empty `targetRoles`, and the send routed through `EmailDispatchService.dispatch` (which honors the master `email_delivery` flag and the per-type flag, writing `skipped` to the outbox when off). Update the tests that count flags/templates (`catalog-sync.spec.ts`, e2e `notifications.api.spec.ts` template list) and prove both states (flag on sends, flag off skips) in Jest.
12. Never log tokens, passwords, authorization headers, children's data, shelter details, guardian details, criminal-record details, uploaded contents, or unnecessary personal data.
13. Every behavior change requires tests. Bug fixes require a regression test. External services and databases must be mocked.
14. Update API docs, module docs, error docs, automation examples, Postman assets, and the changelog when their behavior changes.
15. When a backend change creates or modifies a database schema or feature flow, maintain its PlantUML diagram under `docs/diagrams/`: create the affected diagram if it does not exist, or update it if it already exists. Leave diagrams for schemas and features outside the current change untouched. Database diagrams belong in `docs/diagrams/database/`; feature diagrams belong in `docs/diagrams/flow/<feature-name>/`, with a dedicated folder containing the `.puml` source and `.png` export. Whenever a diagram is created or edited, render its `.png` immediately via `npm run diagrams:generate`.
16. Do not modify environments, deployments, infrastructure, shared databases, or production data without explicit authorization.
17. Preserve unrelated user changes and keep the final diff limited to the requested outcome.
18. After EVERY change, before committing, pushing, or opening/updating a pull request, run locally all four checks in [Verification](#verification--mandatory-before-pushing) below — unit tests, TypeCheck, lint, and Prettier — and fix what your change broke. Never push relying on the CI workflows to discover a failure you could have caught locally (owner rule, 2026-12-25).

## Required Implementation Workflow

1. Read the complete affected module and trace controller → service → repository/provider → DTO.
2. Verify guards, shelter/team scope, relations, statistics definitions, transactions, and error contracts.
3. Implement the smallest cohesive change using dependency injection and explicit types.
4. For schema changes, follow `AI_DATABASE_CHANGE_REQUIREMENTS.md` and let TypeORM generate the migration before continuing.
5. Add or update unit/integration tests and contract/domain documentation.
6. Run the four mandatory local checks in [Verification](#verification--mandatory-before-pushing) — unit tests, TypeCheck, lint, and Prettier — fix any failure your change introduced, and inspect the final diff. Only then commit/push.

When existing code conflicts with the canonical guide, do not copy the inconsistency and do not perform an unrelated mass refactor. Apply the standard within scope and report remaining debt.

## Verification — mandatory before pushing

Owner rule (2026-12-25): after every change, run ALL FOUR checks locally, in this order, BEFORE committing, pushing, or opening/updating a pull request — so the change does not break in the CI workflows (`.github/workflows/unit-tests.yml`, `typecheck.yml`, `lint.yml`, `prettier.yml`). These are the exact commands those workflows run:

```bash
# 1. Unit tests (dummy JWT env only, same as unit-tests.yml — never real secrets)
JWT_SECRET=ci-test-*-not-for-production JWT_EXPIRES_IN=1h JWT_REFRESH_SECRET=ci-test-*-not-for-production npx jest --runInBand --silent

# 2. TypeCheck
npx tsc --noEmit

# 3. Lint (check only, no --fix)
npm run lint:check

# 4. Prettier (check only, does not rewrite; the flag only tolerates the
#    currently-empty test/**/*.ts glob, it does not skip any existing file)
npx prettier --check --no-error-on-unmatched-pattern "src/**/*.ts" "test/**/*.ts"
```

Rules for interpreting the results:

- Fix every failure your change introduced before pushing. Do not push a known-red change hoping CI will sort it out.
- **Prettier:** the 237 pre-existing unformatted files were formatted on 2026-12-25 (PR #23, dedicated formatting commit), so the full check above is green and must stay green — a red Prettier check is a new regression, fix it with `npm run format` (or `npx prettier --write <changed-files>`) before pushing. Generated TypeORM migrations under `database/migrations/` are in `.prettierignore` and outside the checked globs; do not hand-format them.
- A change is incomplete if its unit tests, TypeCheck, or lint fail, or if it adds a new Prettier error. Run build/coverage additionally when the change touches build, bootstrap, or coverage-sensitive behavior (`NODE_OPTIONS='--max-old-space-size=2048' npm run build`, `npm run test:cov -- --runInBand`); the `lint` script applies fixes, so inspect its diff if you use it.
