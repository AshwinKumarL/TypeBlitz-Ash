# TypeBlitz-Ash

TypeBlitz (Type To Drive) is a Three.js typing racer with solo races, an Express/WebSocket multiplayer server, account login, and career stats. The browser talks to Express for Auth and race persistence; Supabase credentials are never bundled into the Vite client.

## Supabase architecture

- Supabase Auth handles email/password registration, login, session verification, token refresh, and per-session logout.
- Express validates bearer tokens with Supabase Auth. WebSocket matchmaking derives `userId` from that verified token, never from a client-supplied ID.
- Auth-created profiles hold display name and career totals. Race results keep a per-player history.
- The database function records a finish and updates totals in one transaction. A server-generated UUID plus a unique `(user_id, race_id)` index makes retries idempotent.
- RLS limits profile and history reads to the owner. Clients may update only their display name; the server secret key can write race results.
- Only authenticated multiplayer races are persisted. Solo and endless results remain browser-local.

## Environment setup

1. Copy `.env.example` to `.env`.
2. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` from the TypeBlitz project. The secret key belongs only on the Express server; never prefix it with `VITE_` or put it in client code.
3. Apply `supabase/schema.sql` to the TypeBlitz project. The project has no pre-existing application tables, so the setup creates the backend objects and backfills any Auth users without replacing user data.
4. Run `npm install` if dependencies are not installed, then `npm run dev`. Vite serves the game on port 5173 and proxies `/api` and `/ws` to Express on port 3001.

Supabase Auth email confirmation settings control whether sign-up returns a session immediately. Add the development and production app origins to the project's Auth URL settings. In this architecture, Auth is mediated by Express; the publishable key is loaded from the server environment and is not injected into browser bundles.

## API and race flow

- `POST /api/auth/register` and `POST /api/auth/login` return access and refresh tokens.
- `POST /api/auth/refresh` rotates an expiring session.
- `POST /api/auth/logout` revokes the current refresh-token session when Supabase is reachable, then the browser clears its local tokens.
- `GET /api/auth/me` validates the access token and returns the authenticated profile and career totals.
- `GET /api/races/recent?limit=8` requires a valid bearer token, returns only that user's newest results, and caps the limit at 20.
- `/ws` validates identity on matchmaking, verifies typing progress server-side, assigns each room a UUID, records authenticated results exactly once, and returns updated stats to the owning client.

## Development and deployment

Without Supabase variables, development uses local JSON accounts under the ignored `server/data/` directory. Partial Supabase configuration fails at startup. Production requires all three Supabase variables unless local JSON auth is intentionally enabled with `ALLOW_LOCAL_AUTH=true` and a `SESSION_SECRET` of at least 16 characters.

Deploy the built client and Express/WebSocket server together, or configure the host to route `/api` and `/ws` to Express. Set the three Supabase variables in the server's secret manager. Do not commit `.env`. Run `npm run build` and `npm test` before deployment.

## Known limits

- Career aggregates currently match the existing app model: race count, wins, and best WPM. Average WPM, accuracy, and total words are not stored as career fields.
- Solo and endless records are local to the browser.
- Supabase revokes refresh tokens on logout. An already issued access JWT remains valid until its configured expiry.
