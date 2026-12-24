# TypeBlitz

TypeBlitz is a browser-based 3D typing racer built with Three.js. Type the displayed passage to drive, practice at your own pace, race other players, or continue a persistent story. A single Node service hosts the production web app, API and WebSocket connections.

## Game modes

| Mode | How it works |
| --- | --- |
| Quick Match | Join the online queue for a race. The server coordinates the passage, countdown, progress and results. |
| Room Match | Create a private room or join friends with a room code. Players receive the same passage and finish when they complete it. |
| Solo Practice | Practice with varied sentences and difficulty. |
| Endless | Continue the fixed Meridian Run story from your saved position. Signed-in players sync checkpoints through Supabase. Reset the story from Settings with confirmation. |
| Typing Test | Run a timed typing test and review the result. Signed-in test results are persisted. |

Passages are normalized to lowercase without punctuation. The garage offers vehicle selection, paint finishes and showroom previews. The progress dashboard shows career stats and recent races. Ranked score storage and its API exist in the backend without a leaderboard UI.

## Architecture

- **Client** — Vite, JavaScript and Three.js render the game, garage, HUD and dashboard.
- **Server** — Express serves the built client and API. WebSockets at `/ws` coordinate online rooms, presence and races.
- **Persistence** — Supabase Auth and Postgres store account data, online results, typing tests, story checkpoints and ranked scores. Story saves use revisions to detect conflicting writes across devices.
- **Local use** — Guests retain local progress. Development can use the local JSON auth store when Supabase is entirely unconfigured. Solo history remains browser-local.

## Local setup

Use Node.js 22.12 or newer supported LTS, and npm.

```bash
npm ci
cp .env.example .env
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env`. Set the Supabase values in `.env` for cloud features. Vite serves the development client on port 5173 and proxies API and WebSocket traffic to the Node server on port 3001. To use local development storage, remove all three Supabase variables from the environment.

## Verification

```bash
npm test
npm run build
npm start
```

The suite covers story checkpoints and reset, private rooms, matchmaking, authentication and reliability, typing validation, speed, maps, audio and pause/leave behavior. The build produces `dist/`. Automated tests use local or simulated persistence where applicable. Verify real Supabase and browser behavior after deployment.

## Supabase setup

Set these server-side environment variables.

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Project HTTPS URL |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase Auth publishable key |
| `SUPABASE_SECRET_KEY` | Server-only secret/service-role key |

Legacy anon and service-role variable aliases are also supported. Never commit secrets or expose the secret key in a `VITE_*` variable. Production requires Supabase by default. Local auth fallback requires explicit `ALLOW_LOCAL_AUTH=true` and a strong `SESSION_SECRET` and is unsuitable for this deployment.

For a fresh database, review and initialize [supabase/schema.sql](supabase/schema.sql). For an existing installation, review and apply the pending files in [supabase/migrations](supabase/migrations/) in order. The project deployment checklist records the migrations previously applied through SQL Editor and explains the migration-history caveat. Never reset a production database. Configure the production HTTPS origin in Supabase Auth site and redirect URL settings.

## Render deployment

Use one **Node Web Service** or the included [render.yaml](render.yaml) Blueprint. The server serves the production client and WebSockets from the same origin.

| Setting | Value |
| --- | --- |
| Build command | `npm ci && npm run build` |
| Start command | `npm start` |
| Health check | `/api/ready` |
| Environment | `NODE_ENV=production`, `TRUST_PROXY=1`, and the three Supabase variables |
| Port | Provided by Render |
| Instances | One |

The in-memory matchmaking queue and presence tracking require a single instance. Free instances may sleep when idle. Use an always-on plan when cold starts are unacceptable. Do not scale to multiple instances without shared matchmaking infrastructure.

After deployment, check `/api/ready`, sign in with a test account, verify a story checkpoint across two browser profiles, and test Quick Match and Room Match with two clients. The public matchmaking verification script enters the real queue, so run it on staging or during a quiet period.

```bash
node scripts/verify_online_public.js https://your-service.onrender.com
```

See [deployment checklist](docs/deployment-checklist.md) and [internet multiplayer guide](docs/internet-multiplayer.md) for release verification.

## Assets

Vehicle attribution and license notes are in [imported vehicle credits](docs/imported-vehicle-credits.md). Confirm that the applicable FanZero license permits browser delivery before publishing. Showroom artwork guidance is in [showroom art prompts](docs/showroom-art-prompts.md).
