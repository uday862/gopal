# Gopal's Game World

A colourful, funny, ad-free game website starring Gopal's real photos across **8 interactive games** — ready for **one-click Vercel deployment** (works standalone right on Vercel AND syncs with Express + MongoDB when connected!).

## The 8 Games

1. **Gopal's Hill Race** — Full-screen endless Hill Climb style game with 2-wheel suspension physics, 6-hole silver `BRAKE` / `GAS` pedals, `RPM` / `BOOST` gauges, marching piggies, scooter chasers, and Gopal's bobbling photo! Only ends when he flips, runs out of energy, or taps Stop.
2. **Gopal Flight** — Dark-city arcade flyer with neon-lime stacked blocks and Gopal's tilted photo card.
3. **Gate Climber 3D** — 3D gate-climbing game built with React Three Fiber + Rapier physics, 10 levels, birds, wind, slippery bars, checkpoints, golden bell, and safety notice.
4. **Photo Puzzle** — Drag or tap-to-swap puzzle (`4`, `9`, `16` pieces).
5. **Balloon Pop** — Hot-air balloon basket number & letter popping game.
6. **Maths Jump** — Jump across platforms to pick the right answer.
7. **Memory Match** — Match costume pairs featuring all 4 cropped photos.
8. **Bike Race** — Dodge cones & collect stars across 3 lanes.

## Deploy to Vercel (Fastest — Zero Backend Setup Needed!)

All 5 cropped photos are bundled in `client/public/photos/`, and `vercel.json` is configured at both the repo root and inside `client/`. High scores & settings automatically save in the browser (`localStorage`) when deployed standalone on Vercel.

### Option 1: Deploy via GitHub + Vercel Dashboard
1. Push this folder to a GitHub repository.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repo.
3. Leave **Root Directory** as `./` (our root [vercel.json](vercel.json) automatically installs & builds `client/dist` with SPA routing!).
4. Click **Deploy** — live in ~60 seconds!

### Option 2: Deploy straight from terminal with Vercel CLI
```powershell
cd "c:\Users\Devi Digitals\OneDrive\Desktop\gopal"
npx vercel --prod
```

## Optional: Also Deploy the MongoDB API on Vercel

If you want shared cloud scores across devices:
1. Create a MongoDB Atlas cluster and copy its connection string.
2. Import `/server` as a second Vercel project (or set Root Directory to `server` — `server/vercel.json` and `server/api/index.js` are ready!).
3. Add env vars in Vercel:
   - `MONGODB_URI` = your Atlas connection string
   - `CLIENT_ORIGIN` = your frontend Vercel URL (e.g. `https://gopal-games.vercel.app`)
   - `HERO_NAME` = `Gopal`
   - `HERO_AGE` = `5`
4. Copy the deployed backend URL into the frontend Vercel project's env var:
   - `VITE_API_URL` = `https://your-server.vercel.app`
5. Redeploy the frontend.

## Run Locally
```powershell
# Terminal 1 (Backend API + MongoDB)
cd "c:\Users\Devi Digitals\OneDrive\Desktop\gopal\server"
npm run dev

# Terminal 2 (Frontend Vite)
cd "c:\Users\Devi Digitals\OneDrive\Desktop\gopal\client"
npm run dev
```
Open `http://localhost:5173`.
