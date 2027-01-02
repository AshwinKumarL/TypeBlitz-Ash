<div align="center">

# TypeBlitz

**A cinematic 3D typing racer with live multiplayer, private rooms and a persistent story.**

Built with Three.js, Vite, Express, WebSockets and Supabase.

</div>

---

TypeBlitz turns typing accuracy and speed into forward motion on a 3D race course. Players type meaningful passages to drive, compete in online races, practice against the fleet or continue the Meridian Run story. The garage, live HUD and progress dashboard bring the racing experience together in one browser application.

## Contents

- [Game modes](#game-modes)
- [Features](#features)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Database setup](#database-setup)
- [Production deployment](#production-deployment)
- [Verification and operations](#verification-and-operations)
- [API reference](#api-reference)
- [Project structure](#project-structure)
- [Asset credits](#asset-credits)

## Game modes

| Mode | Experience |
| --- | --- |
| **Quick Match** | Enter the public matchmaking queue. The server coordinates the race, validates typing progress and records authenticated finishes. |
| **Room Match** | Create a private room or join with a room code. Friends receive the same passage and race to its completion. |
| **Solo Practice** | Practice with varied sentences and difficulty against the AI fleet. |
| **Endless** | Follow the fixed Meridian Run story. Resume from the saved character position and reset progress from Settings after confirmation. Signed-in checkpoints sync through Supabase. |
| **Typing Test** | Run a timed test and review speed and accuracy. Signed-in results are stored in the account history. |

Passages are normalized to lowercase without punctuation. The passage library selects varied sentences for practice and racing. Endless follows a consistent story so a saved position remains meaningful across sessions.

## Features

- **3D racing** — live speed, accuracy, position and distance displays, rotating environments, vehicle effects and audio.
- **Garage and showroom** — select vehicles and metallic paint finishes, with dedicated showroom previews and cinematic home scenes.
- **Multiplayer** — public matchmaking, private room codes, shared passages, connection recovery and server-side progress validation.
- **Progress** — career statistics, recent races and timed test history. Guest and solo history is stored locally where applicable.
- **Cloud checkpoints** — authenticated Endless progress is stored in Supabase. Revision checks detect conflicting writes from different devices.
- **Ranked score storage** — server routes and database tables support ranked scores. The website currently has no leaderboard interface.
- **Responsive interface** — navigation, game-mode tiles, settings and race displays adapt to the viewport.

## Architecture

```text
Browser
  ├── Vite-built interface and Three.js scene
  ├── HTTP /api ──────────────┐
  └── WebSocket /ws ──────────┤
                             ▼
                      Express / Node.js
                        ├── Matchmaking and room state
                        ├── Auth and persistence API
                        └── Supabase Auth + Postgres
```

Production uses one Node web service to serve the built client, API and WebSocket endpoint from the same HTTPS origin. The browser automatically uses secure WebSockets on HTTPS. The matchmaking queue and presence are held in process memory, so the service must run as a single instance until shared infrastructure is introduced.

Supabase credentials stay on the server. Row-level security protects account data, and trusted server operations write race results, typing tests and story checkpoints. Story writes use a revision-based compare-and-swap operation to prevent stale devices from overwriting newer progress.

## Getting started

### Prerequisites

- Node.js 22.12 or newer and npm. The project was verified locally with Node.js 24.
- A Supabase project for cloud authentication and persistence. Local development can run without Supabase using the JSON auth fallback.

### Install and run

```bash
git clone https://github.com/AshwinKumarL/TypeBlitz-Ash.git
cd TypeBlitz-Ash
npm ci
cp .env.example .env
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env` for the copy step. Configure the server-side variables below for cloud features. For local JSON auth, remove all Supabase variables from the environment and the local `.env` file.

Open `http://localhost:5173`. Vite proxies `/api` and `/ws` to the Node server on port 3001. The development command starts both processes.

### Run the production build locally

```bash
npm run build
npm start
```

The server serves `dist/` on the configured `PORT`, which defaults to 3001. Production mode requires Supabase unless local auth has been explicitly enabled. Use the Render configuration for the actual production environment.

## Environment variables

| Variable | Required in production | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | Yes | HTTPS URL of the Supabase project |
| `SUPABASE_PUBLISHABLE_KEY` | Yes | Publishable key for Supabase Auth requests |
| `SUPABASE_SECRET_KEY` | Yes | Server-only secret or service-role key for trusted database operations |
| `NODE_ENV` | Yes | Set to `production` |
| `TRUST_PROXY` | On Render | Set to `1` for the trusted reverse proxy |
| `PORT` | Provided by Render | HTTP and WebSocket listening port |
| `ALLOW_LOCAL_AUTH` | No | Leave disabled in production |
| `SESSION_SECRET` | Local fallback only | Strong secret required when explicitly enabling local auth in production |

The legacy `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` aliases are supported. Never commit `.env`, expose the secret key in a `VITE_*` variable, or include credentials in logs. Partial Supabase configuration causes startup to fail.

## Database setup

1. Confirm the target project in Supabase and take an appropriate backup before changing an existing production database.
2. For a new project, review and apply [supabase/schema.sql](supabase/schema.sql). For an existing project, review and apply only pending files from [supabase/migrations](supabase/migrations/) in order.
3. Configure the Supabase Auth site URL and redirect allowlist for the production HTTPS origin.
4. Verify the schema and RPCs, then test sign-in and a checkpoint using a test account.

The [deployment checklist](docs/deployment-checklist.md) records the migrations previously applied through SQL Editor. SQL Editor execution does not update Supabase CLI migration history. Reconcile that history before using a CLI migration push. Never reset the production database.

The schema includes profiles, race results, typing-test results, story progress and ranked scores. Auth creates profile rows through a database trigger. Sensitive profile data remains private.

## Production deployment

### Render

Deploy [render.yaml](render.yaml) as a Blueprint or configure one Node Web Service manually.

| Setting | Value |
| --- | --- |
| Build command | `npm ci && npm run build` |
| Start command | `npm start` |
| Health check | `/api/health` |
| Environment | Production settings and server-only Supabase credentials |
| Instances | One |

The health check keeps the realtime service available independently of cloud schema readiness. Check `/api/ready` separately after every deployment to verify Supabase. For an existing Render service, set its Health Check Path to `/api/health` in the dashboard.

Deploy the reviewed release branch, then check the service logs and readiness endpoint. Free instances may sleep when idle and take time to wake. Use an always-on plan if cold starts are unacceptable.

### Release checklist

- [ ] Run `npm ci`, `npm test` and `npm run build` against the release commit.
- [ ] Confirm the intended Supabase project, migration state and Auth URL settings.
- [ ] Confirm Render has the required server-side environment variables.
- [ ] Confirm vehicle licenses permit browser delivery.
- [ ] Check `GET /api/ready` after deployment.
- [ ] Sign in with a test account and verify a typing-test result and an Endless checkpoint.
- [ ] Resume the checkpoint in a second browser profile and verify reset behavior.
- [ ] Test Quick Match and Room Match with two independent clients.

See the [internet multiplayer guide](docs/internet-multiplayer.md) for the public matchmaking verification script and its impact on the live queue.

## Verification and operations

```bash
npm test
npm run build
```

The automated suite covers story checkpoints and reset, private rooms, matchmaking, authentication, reliability, typing validation, speed, maps, audio and pause/leave behavior. Local tests use simulated or local persistence where applicable. Hosted Supabase and cross-device play still require release-environment checks.

The health endpoint `/api/health` reports service availability. The readiness endpoint `/api/ready` also checks required Supabase tables when configured. Readiness does not replace an authenticated write test or a two-client race.

To check a deployed matchmaking service during a quiet period, run the following command from the project root with the real service URL.

```bash
node scripts/verify_online_public.js https://your-service.onrender.com
```

This script joins the public queue with temporary guest clients. If multiplayer appears offline, verify that the Node service is running, the browser can reach `/ws` over HTTPS and all clients connect to the same service instance.

## API reference

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Service health and online player counts |
| `GET /api/ready` | Database schema readiness |
| `POST /api/auth/register`, `/login`, `/refresh`, `/logout` | Account and session operations under `/api/auth` |
| `GET /api/auth/me` | Validate the bearer session and return the profile |
| `GET /api/races/recent` | Authenticated recent race history |
| `POST /api/typing-tests` | Persist a validated timed test |
| `GET /api/story/progress` | Read the authenticated story checkpoint |
| `PUT /api/story/progress` | Save a checkpoint with its expected revision |
| `POST /api/story/ranked/start`, `/finish` | Backend ranked session operations |
| `GET /api/story/leaderboard` | Backend ranked scores |
| `WS /ws` | Presence, matchmaking, room and race messages |

Authenticated endpoints use bearer tokens. WebSocket room state is ephemeral and is lost when the service restarts.

## Project structure

```text
src/                 Browser game, UI, styles, audio and vehicle rendering
src/assets/          Interface artwork, logos and imported vehicle assets
public/              Static models, music and showroom images
server/              Express API, auth, story storage and multiplayer rooms
shared/              Passage generation, story data and shared race configuration
supabase/            Database schema and versioned migrations
scripts/             Automated verification and deployment checks
docs/                Deployment, multiplayer and asset documentation
```

## Asset credits

Vehicle attribution, source links and license notes are maintained in [imported vehicle credits](docs/imported-vehicle-credits.md). Confirm that the applicable FanZero license permits browser delivery before publishing. Showroom artwork generation guidance is documented in [showroom art prompts](docs/showroom-art-prompts.md).
