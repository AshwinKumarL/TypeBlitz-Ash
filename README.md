# TypeBlitz

TypeBlitz (Type To Drive) is a Three.js typing racer with solo and endless modes, a timed typing test, a garage, and WebSocket multiplayer. An Express service hosts the production frontend and mediates Supabase Auth and persistence.

## Supabase and account data

- Express uses `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY`. Legacy `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` aliases remain supported.
- The publishable key is used for Auth requests. The secret/service-role key is server-only, bypasses RLS, and must never be put in a `VITE_*` variable or frontend bundle.
- Supabase Auth creates each `profiles` row through the `on_auth_user_created` trigger. The app reads only explicit profile columns; legacy `profiles.email` values, if present, remain private.
- `race_results` stores authenticated online finishes. A unique `(user_id, race_id)` index and `record_race_result` RPC make result writes idempotent and update career totals in one transaction.
- `typing_test_results` stores timed test history. The `record_typing_test_result` RPC inserts the result and updates typing-test totals atomically.
- RLS limits profile, race-history and typing-test-history reads to the owner. Only the trusted server role can write race and typing-test results.
- Solo and endless race history remains browser-local. Guests can use the typing test and their local results remain in the browser.

The consolidated, idempotent database setup is in [`supabase/schema.sql`](supabase/schema.sql). It preserves existing profiles and race results, adds typing-test fields/table/functions, and replaces policies without granting public profile access. The hosted project was inspected during integration; run the reviewed SQL through the Supabase migration workflow before enabling the typing-test persistence in a deployment.

## Local development

1. Copy `.env.example` to `.env` and set the Supabase project publishable and secret keys. Do not commit `.env`.
2. Install the exact locked dependencies with `npm ci`.
3. Start the game and API together with `npm run dev`. Vite serves the client on port 5173 and proxies `/api` and `/ws` to Express on port 3001.
4. Run `npm test` and `npm run build` to verify the game and production client.

In development, omit all Supabase variables to use local JSON auth in the ignored `server/data/` folder. A partial Supabase configuration fails during server startup. Production requires Supabase unless local JSON auth is deliberately enabled with `ALLOW_LOCAL_AUTH=true` and a strong `SESSION_SECRET`.

Supabase Auth email-confirmation settings determine whether signup immediately returns a session. Configure the local and production origins in the project's Auth URL settings.

## API and multiplayer flow

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, and `POST /api/auth/logout` manage Auth sessions.
- `GET /api/auth/me` validates a bearer token and returns the user's profile and career stats.
- `GET /api/races/recent?limit=8` returns only the authenticated user's most recent online races.
- `POST /api/typing-tests` validates and persists an authenticated typing-test result.
- WebSocket matchmaking validates the optional bearer token and derives the player ID from that token. The server validates typing progress, assigns a UUID to each race, records each authenticated player's result once, and sends the updated stats to that player.
- The browser uses same-origin `/api` and `/ws` paths. WebSocket URLs switch to `wss://` automatically when the site is served over HTTPS.

## Render deployment

Use one Render Web Service for Express, the built Vite frontend, and WebSockets:

- **Build command:** `npm ci && npm run build`
- **Start command:** `npm start`
- **Environment:** `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`; Render supplies `PORT`.

The Express process serves `dist/`, falls back to `dist/index.html` for client routes, hosts `/api` and `/ws`, and binds to `0.0.0.0`. Set the production origin in Supabase Auth URL settings. Do not deploy until the reviewed database migration is applied and hosted Auth/persistence flows are verified.

## Current limits

- Career aggregates are race count, wins, best WPM, timed test count, and best accuracy.
- Solo and endless race history is local to the browser; only online multiplayer races are persisted as races.
- Supabase logout revokes the refresh-token session; an already issued access JWT can remain valid until expiry.
