# web

The Shiftify web app: a SvelteKit single-page app with Keycloak login that talks to `bff` over GraphQL.

Part of [Shiftify](https://github.com/shiftify-rso/shiftify). See the [general spec](https://github.com/shiftify-rso/shiftify/blob/main/docs/SPEC.md).

|      |                    |
| ---- | ------------------ |
| Tier | Shiftify-specific  |
| Owns | —                  |
| Spec | [SPEC.md](SPEC.md) |

## Status

The app includes sign in, employee management, weekly availability, and a first schedule planner. Managers can create company-wide weekly drafts, add shifts, see saved availability in the assignment choices, and assign employees. Employees see their shifts on published schedules. Schedule publishing is still disabled in the service. In the cluster, GraphQL goes to `bff`; schedule requests use the schedule REST API at `/api/schedule`. The Tilt web config uses the services, while the Vite dev server's `static/config.json` uses browser mocks.

## Run it

Both ways need the platform from [`infra`](https://github.com/shiftify-rso/infra) with at least the `core` profile (Keycloak + gateway): `cd ../infra && make up PROFILE=core`.

### In the cluster (Tilt)

```sh
cd ../infra
make up PROFILE=all SERVICES="staff auth availability rules schedule bff web"
```

Open http://localhost/ and sign in as `admin` (password from `make creds`). Tilt rebuilds the image on every change (about a minute). The schedule page needs `schedule` and `rules` loaded; employees and availability display need `staff`, `auth`, `availability`, and `bff` too.

### Dev server (fast reload)

Needs Node.js 22.12+ (`nvm install --lts`).

```sh
npm install
npm run dev          # http://localhost:5173
```

Sign in with the same Keycloak users. The realm allows `http://localhost:5173` as a redirect (infra `envs/dev/realm`). Settings come from [`static/config.json`](static/config.json); with `"mock": false`, `/graphql` is proxied to http://localhost (the gateway).

### Users (dev realm)

| User    | Role     | Sees                                                                |
| ------- | -------- | ------------------------------------------------------------------- |
| `admin` | admin    | Employees (add, view anyone's availability); no own availability    |
| `test`  | employee | Availability (own week); has a fixed `employee_id` in the dev realm |

Passwords: `make creds` in `infra`. The mock keeps its data in the browser's localStorage; `shiftifyMock.reset()` in the browser console restores the seed data.

## Test

```sh
npm test             # unit tests (Vitest)
npm run check        # type check (svelte-check)
npm run lint         # Prettier + ESLint
npm run build        # static build into build/
```

## Configuration

Runtime config is `/config.json`, served by nginx from the ConfigMap `web-config` (Helm `config.*`). Changes reach running pods within about a minute and apply on the next page load; no restart.

| Key           | Purpose                                                 | Default                                                     |
| ------------- | ------------------------------------------------------- | ----------------------------------------------------------- |
| `authority`   | OIDC issuer; a path is resolved against the page origin | `/auth/realms/shiftify-dev`                                 |
| `clientId`    | Keycloak client (public, PKCE)                          | `web`                                                       |
| `graphqlUrl`  | bff GraphQL endpoint                                    | `/graphql`                                                  |
| `scheduleUrl` | Schedule REST API prefix                                | `/api/schedule`                                             |
| `mock`        | use browser GraphQL and local schedule mocks            | `false` (`true` in `static/config.json` for the dev server) |

Helm values: `chart/values.yaml` (defaults), `values-dev.yaml` (kind, Tilt), `values-prod.yaml` (AKS, Argo CD). No secrets: the OIDC client is public.

## How it works

- **Login:** [`src/lib/auth/auth.svelte.ts`](src/lib/auth/auth.svelte.ts) wraps `oidc-client-ts` (authorization code + PKCE). Every page except `/callback` and `/signed-out` requires a session; the root layout redirects to Keycloak and returns to the same page. Roles come from the access token's `realm_access.roles` and only decide what the UI shows; bff enforces them.
- **API:** [`src/lib/graphql`](src/lib/graphql): the urql client adds the Bearer token; operations live in `operations.ts`, and their types are generated from `schema.graphql`.
- **Schedule:** [`src/lib/schedule`](src/lib/schedule) calls the protected schedule REST API with the signed-in access token. In mock mode, schedules are stored locally in the browser; its validation status is mock-only. Draft shifts display saved weekly availability from the existing BFF query before assignment. Unavailable times are disabled in the assignment picker; preferences remain advisory.
- **Contract:** `schema.graphql` is a copy of [`bff/contracts/schema.graphql`](https://github.com/shiftify-rso/bff/blob/main/contracts/schema.graphql). After a contract change in bff, run `npm run schema:sync` (copies from `../bff`, or from GitHub) and commit the regenerated types.
- **Mock bff:** [`src/lib/mocks`](src/lib/mocks): MSW's service worker answers `/graphql` by executing the query against that schema with graphql-js, applying bff's rules (roles, validation codes, idempotency keys). Requests without a token get 401, like at the gateway.
- **Availability:** [`src/lib/availability`](src/lib/availability): `week.ts` converts between bff's slots (`MONDAY 08:00–16:00 PREFER`) and a 7 × 48 grid of half-hour cells; `week-grid.svelte` paints cells by click or drag. Saving sends the whole week with the version it was loaded at, so a save from another tab is reported instead of overwritten.
- **UI components:** [`src/lib/components/ui`](src/lib/components/ui) holds shadcn-svelte components (style `vega`), owned by this repo. Add more with `npx shadcn-svelte@latest add <name>` ([`components.json`](components.json) has the settings).

## Layout

```
src/routes/            pages: / · /schedule · /availability · /employees · /employees/new · /employees/[id]/availability · /callback · /signed-out
src/lib/auth/          OIDC login, token claims
src/lib/graphql/       schema copy, operations, generated types, client, error mapping
src/lib/mocks/         mock bff (contract-based) + MSW setup
src/lib/employees/     form validation and labels
src/lib/availability/  week ↔ slots conversion, week grid component
src/lib/schedule/      schedule REST client and local mock data
src/lib/components/    app shell, shadcn-svelte components (ui/)
static/config.json     runtime config for the dev server
nginx/, Dockerfile     image: static build served by nginx-unprivileged on :8080
chart/                 Helm chart (Deployment, Service, ConfigMap, HTTPRoute)
Tiltfile               loaded by infra's Tiltfile (SERVICES=web)
```

## CI

[`.github/workflows/ci.yml`](.github/workflows/ci.yml): every PR runs `npm ci`, then lint, type check (`svelte-check`), unit tests and the build. On `main` and `vX.Y.Z` tags it then builds the image, stops if Trivy finds a critical vulnerability with a fix available, pushes `ghcr.io/shiftify-rso/web:<commit sha>` (plus the version on tags), and attaches an SPDX SBOM (Syft); image and SBOM are signed with cosign (keyless, GitHub OIDC). Dependabot opens weekly grouped update PRs. Nothing deploys from CI: Argo CD will pull new `main` images (AGENTS.md → CI).

## License

[Apache-2.0](LICENSE)
