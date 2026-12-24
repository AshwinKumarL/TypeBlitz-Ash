# TypeBlitz deployment checklist

## Database

The existing TypeBlitz configuration identifies project vzlthhevzbjzbkgoizuq. Confirm the project in Supabase before applying SQL.
On 2026-12-24 the two migrations below were applied to the TypeBlitz production project through SQL Editor. Live table and RPC checks passed. SQL Editor execution does not register CLI migration history. Reconcile the migration history before a future CLI push.
1. supabase/migrations/20261224150000_typing_test_persistence.sql
2. supabase/migrations/20261224154353_endless_story_progress.sql

For a new database, initialize supabase/schema.sql first. Never reset a production database.

## Render

Use one Node web service. Build with npm ci && npm run build and start with npm start.
The included render.yaml checks /api/health for realtime availability. Check /api/ready separately for Supabase schema readiness. Set the Health Check Path to /api/health manually for an existing Render service. Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY in the server environment. Keep secrets out of Git and leave local auth disabled.
Configure the Supabase Auth site URL and redirect allowlist with the actual HTTPS origin.
Deploy the intended branch after the database is ready. Verify /api/ready, email sign-in, story resume on a second browser, ranked scores and Quick Match from two clients. The in-memory queue requires one instance.
