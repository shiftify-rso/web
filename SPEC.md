# `web` — Service Spec

## Purpose
- **Tier:** Shiftify-specific (general SPEC §10)
- **Responsibility:** Shiftify web app (SvelteKit).

## Resolved open decisions
| ID | Choice | Why |
|---|---|---|
| O-ui | Custom SvelteKit half-hour week grid for employee editing and read-only detail; admin gets an employee-by-day weekly comparison matrix. shadcn-svelte + Tailwind CSS, no calendar library in this slice | Recurring preferences map directly to half-hour cells and existing API time ranges. A custom grid supports click/drag and keeps the model reusable; date-based calendars and schedule timelines can be added later |

## Owned data
None. The UI holds a typed presentation model; employee data remains owned by `staff` and availability by `availability`.

## API
The current UI calls service REST APIs through Envoy. This meets the course GUI requirement that the frontend communicate with microservices through REST. The browser sends the Keycloak access token as a bearer token; service authorization and tenant scope remain enforced by each service.

| Service | API path through Envoy | Use |
|---|---|---|
| `staff` | `/api/staff/v1/employees` | Admin employee directory and creation |
| `availability` | `/api/availability/v1/availability/me` | Employee's recurring week read and replace |
| `availability` | `/api/availability/v1/availability/employees/{id}` | Admin team week read |

The BFF remains the planned GraphQL API for future composed UI queries; these pages currently do not depend on BFF resolvers.

Initial pages:
| Route | Audience | Purpose |
|---|---|---|
| `/availability` | Employee, manager | Edit the caller's recurring week in 30-minute increments |
| `/team-availability` | Admin | Compare employee ranges by weekday and inspect one person's detailed calendar |
| `/employees` | Admin | List employees and create an employee or admin account |

The staff directory is admin-only until staff supports department-scoped manager access. Employees must have an `employee_id` claim to edit their own availability. Adding an employee writes through `staff`; `auth` provisions the Keycloak account and sends its password-setup invitation asynchronously from `employee.created`.

Login uses the Keycloak `web` public client with OIDC authorization code flow and PKCE S256. Access tokens stay in memory and are refreshed by the Keycloak adapter before API calls. The local Vite server proxies `/api` requests to the kind gateway at `http://localhost`; set `VITE_KEYCLOAK_URL` at build time only when Keycloak uses a different public base URL.

## Events
| Direction | Event | Schema (Apicurio ID) | Notes |
|---|---|---|---|
| produces | | | |
| consumes | | | idempotency key, ordering |

## Tasks (RabbitMQ)
Queues produced or consumed, retries, DLQ. Omit if none.

## Dependencies
| Needs | From | Mechanism (sync call / replica) | Protocol |
|---|---|---|---|
| Employee directory and creation | `staff` via Envoy | Synchronous | REST/JSON with bearer JWT |
| Recurring availability | `availability` via Envoy | Synchronous | REST/JSON with bearer JWT and ETag/If-Match |
| Login and current identity/role | Keycloak via Envoy | OIDC | OAuth2/OIDC authorization code + PKCE S256 |

## Failure behaviour
If Keycloak is unavailable, the user cannot sign in or refresh a token. If `staff` or `availability` is unavailable, its related page reports an error and allows a retry; unsaved availability remains in the current page only. A stale availability ETag is shown as a conflict and must be reloaded before another save.

## Config & secrets
`VITE_KEYCLOAK_URL` optionally sets the browser-visible Keycloak base URL (default: `http://localhost/auth` on the local Vite port, otherwise the current origin plus `/auth`). Client ID is `web` and realm is `shiftify-dev` in the local setup. No client secret is used in the browser.

## Acceptance tests
- General requirement 15 (GUI, mandatory): accessible responsive SvelteKit UI.
- Authentication: an invited employee signs in with Keycloak, and role-gated navigation reflects the token's realm role.
- Employee flow: an admin lists employees and creates an employee or admin; `staff` emits `employee.created` and `auth` provisions the invited identity.
- Availability flow: an employee edits and persists recurring `prefer`, `prefer_not`, and `unavailable` blocks; an admin can compare employee weeks.
- API integration: browser requests reach `staff` and `availability` through Envoy REST routes; backend services validate JWT roles and organization scope.
