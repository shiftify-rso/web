# web

Shiftify web app (SvelteKit).

Part of [Shiftify](https://github.com/shiftify-rso/shiftify). See the [general spec](https://github.com/shiftify-rso/shiftify/blob/main/docs/SPEC.md).

| | |
|---|---|
| Tier | Shiftify-specific |
| Owns | — |
| Spec | [SPEC.md](SPEC.md) |

## What it does
The initial UI slice connects account management and recurring weekly availability to the services:
- `/employees`: an admin lists employees and creates employee, manager or admin accounts. `staff` stores the employee and emits an event; `auth` provisions the Keycloak user and sends a password-setup invitation.
- `/availability`: a signed-in employee marks preferred, avoided and unavailable times on a seven-day calendar in half-hour blocks. Click or drag to select time; adjacent blocks are grouped into ranges and saved to `availability` with ETag concurrency checks.
- `/team-availability`: an admin compares the organization's employees across the week, then selects a person for a detailed half-hour calendar.

The UI uses Keycloak OIDC authorization code flow with PKCE S256. It calls `staff` and `availability` REST APIs through Envoy using short-lived bearer tokens. On the local Vite server, `/api` is proxied to the kind gateway at `http://localhost`. The team page loads the employee directory and reads each employee's week from `availability`.

Availability pages share one typed weekly model independent of presentation. On narrow screens the calendar scrolls in both directions and the team matrix scrolls horizontally, keeping day/time cells readable rather than compressing them. Team directory access is admin-only until staff supports department-scoped manager access.

## Run
Requires Node.js 22.17 or newer and npm.

```sh
npm install
npm run dev -- --host 0.0.0.0  # http://localhost:5173 (reachable from Windows when running in WSL)
```

Run the kind platform with the `staff`, `auth` and `availability` services before using the connected pages. The local Keycloak realm already contains the `web` public client with redirect URLs and PKCE S256 for ports 80 and 5173. Set `VITE_KEYCLOAK_URL` if Keycloak is not available at `http://localhost/auth`.

The browser does not need a client secret. New employee account invitations arrive through the configured mail service after the asynchronous `employee.created` event is processed.

The project follows the general spec's SvelteKit, TypeScript, Tailwind CSS and shadcn-svelte stack. The BFF GraphQL API remains reserved for future composed views; these current screens use REST to meet the course GUI requirement. See [SPEC.md](SPEC.md) for routes, auth, data ownership and access boundaries.

## License
[Apache-2.0](LICENSE)
