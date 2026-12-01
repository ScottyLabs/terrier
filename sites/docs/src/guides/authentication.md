# Authentication

Terrier manages OpenID Connect on the Rust backend. Keycloak handles Google and InCommon sign-in. Tokens stay in Valkey; the browser receives an opaque session cookie.

## Configuration

Configure these settings before the server opens the listener:

| Setting | Purpose |
| -- | -- |
| `DATABASE_URL` | PostgreSQL connection |
| `VALKEY_URL` | Session store connection |
| `APP_URL` | Public frontend/API origin, without a path |
| `KEYCLOAK_URL` | Keycloak base URL |
| `KEYCLOAK_REALM` | Realm name |
| `OIDC_CLIENT_ID` | Confidential Keycloak client |
| `OIDC_CLIENT_SECRET` | Client secret |
| `OAUTH_RELAY_URL` | Optional registered Ricochet callback URL; omit for direct callbacks |
| `INSTANCE_ADMIN_SUBJECTS` | JSON array of subjects under the configured issuer |

Use `[]` for no instance admins. Local development sets this explicitly. Deployed instances must configure it through secretspec. Loading this setting does not implement authorization checks.

HTTPS is required except for loopback development URLs. Cookies are host-only, HttpOnly, SameSite=Lax, and Secure on HTTPS. Sessions expire after 48 hours of inactivity. PostgreSQL, Valkey, and Keycloak discovery failures prevent startup.

## Sign-in

Navigate to `/api/auth/login?return_to=/dashboard`. The destination must be a local application path. Terrier sends the browser through Keycloak to `/api/auth/callback`, optionally through Ricochet, validates the response, rotates the session ID, and completes local user synchronization before redirecting to the requested page. Without a destination, sign-in returns to `/`.

For ScottyLabs deployments using Ricochet, register `OAUTH_RELAY_URL` as the Keycloak client's redirect URI. Ricochet's state contains the Terrier callback destination and a random value checked against the server session. For a direct callback, leave `OAUTH_RELAY_URL` unset and register `<APP_URL>/api/auth/callback` with Keycloak. Self-hosted installations can use their own Keycloak instance without a relay.

Terrier owns the login and session lifecycle and uses `openidconnect` for protocol and token validation. Login attempts expire after ten minutes and are consumed before the authorization code exchange. Provider denials require a new login. Existing sessions from the previous authentication implementation require a new sign-in after upgrading.

The flow uses PKCE and validates the ID token's signature, issuer, audience, expiry, nonce, and authorized party. Callback issuer parameters must match the configured issuer and are required when discovery advertises them. Request the email and profile scopes, with nonempty email and name claims mapped in Keycloak.

The frontend and API must share `APP_URL`. The Vite development server proxies `/api` to port 3000 so the callback receives the same host cookie.

Rejected refresh tokens require a new sign-in. Refresh responses must include a valid ID token for the same subject and authentication time. If the provider includes a nonce, it must match the original login. An omitted refresh token preserves the previous one. Provider and storage failures return server errors. Login failures do not redirect silently to the home page. Provider metadata and signing keys refresh every 15 minutes. Refresh failures are logged; token validation continues against the cached keys until the next successful refresh. A newly activated signing key may require up to 15 minutes to become available without a restart.

## Logout

`POST /api/auth/logout` deletes the local session and leaves Keycloak SSO intact. It requires the session-bound `x-csrf-token` header and rejects a foreign Origin. Successful deletion returns 204; storage failures return 500.

## Request authentication

`GET /api/auth/status` returns `user` and `csrf_token`. Both are null when signed out. The user contains its Terrier ID, email, display name, and the `given_name`, `family_name` and `school` from sign-in, which are null when the provider did not send them. Tokens and other provider identity details are never returned. Responses use `Cache-Control: no-store`.

Each login stores the `given_name` and `family_name` claims and the realm's university claims: `school`, `eduperson_principal_name` and `eduperson_scoped_affiliation`. Values missing from the latest login are cleared, so they always match the current sign-in.

Terrier trusts authentication from its configured Keycloak issuer and does not require the `email_verified` claim or send a separate verification email. Identity uses the validated issuer and subject; email is profile data, not an identity key.

Register application routes through `auth::middleware::application_routes`, then nest them under `/api` within the session layer. Handlers extract `CurrentUser` to access the local user. The middleware rejects anonymous requests with 401 and unsafe requests without a matching CSRF token with 403. Database and session failures return 500 and stop handler execution.

Requests with a session cookie acquire a session-specific Valkey lock before loading the session and release it after the response-time save. This serializes refresh, callback, and logout across server replicas. Lock acquisition waits at most five seconds. Requests holding a lock have a 30-second deadline, shorter than the 60-second lock lease. Contention, timeout, and lock-store failures return 500; a crashed server's lock expires automatically. Unknown API paths return JSON 404 responses, including when serving the frontend.

Health, auth status, login, callback, and logout remain outside the application authentication gate. An explicit `return_to` path starts a fresh login.

See [API routes and policies](/guides/api-routes/) for the own-profile policy, route registration, shared errors, and typed client usage.

Applicants can start with university sign-in or open **University not found?** to continue with Google. Terrier sends the provider choice to the Keycloak realm using the configured `university` and `google` broker aliases. The Keycloak account identifies the applicant. Applicants who switch providers need to link both identities to the same Keycloak account to keep access to their application.
