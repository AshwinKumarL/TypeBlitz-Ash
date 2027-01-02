# Internet multiplayer deployment

TypeBlitz needs a long-running Node web service for its WebSocket rooms. A static-only host cannot run Quick Match. Keep one instance while rooms and online counts live in process memory.

## Render

1. Apply the reviewed Supabase schema and configure the project Auth URL settings for the production HTTPS origin.
2. Create a Render Blueprint from this repository using `render.yaml`. Select the branch containing the intended release.
3. Supply `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` as server environment variables. Keep the secret out of Git and client variables.
4. Deploy. Render builds the frontend and starts Express on its assigned port. The same HTTPS origin serves the game, API and secure WebSockets.
5. Open the public URL from two separate devices or browser profiles and select Quick Match on both. Confirm they enter the same race and see each other move.

The free service can sleep when idle and may take time to wake. Use an always-on plan if immediate availability is required. Do not scale to multiple instances until matchmaking and presence use shared infrastructure.

## Verification

Run `node scripts/verify_online_public.js https://your-service.onrender.com` from the project root after deployment. This opens two temporary guest connections, joins a shared Quick Match and checks the countdown. Run it against staging or during a quiet period because it enters the real queue. It leaves the queue when finished. Browser testing across different networks is still needed to confirm real-world play.
