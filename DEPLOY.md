# Deploying QuizMaster Pro for free

| Part | Host | Why |
|------|------|-----|
| Frontend (Next.js) | Vercel Hobby | Free, built for Next.js |
| Backend (Express + Socket.IO) | Render free web service | Needs a long-running process for WebSockets and in-memory rooms |
| Database | MongoDB Atlas M0 | Free replica set (Prisma needs transactions) |

The backend cannot run on Vercel. Vercel functions are short-lived and stateless, so Socket.IO connections
drop and live game rooms (held in memory) vanish between requests. Multiplayer would not work.

Free-tier limits: Render spins the backend down after ~15 min idle (first request takes ~30-60 s to wake).
A restart or redeploy ends any live games. Run a single instance only.

## 1. Database (MongoDB Atlas)

1. Create a free M0 cluster at https://cloud.mongodb.com.
2. Database Access: add a user with a strong password.
3. Network Access: allow `0.0.0.0/0` (Render free has no fixed IP).
4. Copy the connection string and add a database name:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/quizmaster?retryWrites=true&w=majority`
5. Create indexes and collections once from your machine:
   ```bash
   cd backend
   DATABASE_URL="<the string above>" npx prisma db push
   ```
6. Optional demo data: `DATABASE_URL="<string>" npm run db:seed` (only if you want the sample accounts, change their passwords).

## 2. Backend (Render)

1. Push this repo to GitHub.
2. Render dashboard -> New -> Blueprint -> pick the repo. It reads `render.yaml`.
3. Fill the prompted variables:
   - `DATABASE_URL`: the Atlas string.
   - `CORS_ORIGIN`: your Vercel URL (set it after step 3, then redeploy). Comma-separate several origins if needed.
   - `GOOGLE_API_KEY`: optional (AI questions). Use a **new** key.
4. `JWT_SECRET` and `JWT_REFRESH_SECRET` are generated for you.
5. After deploy, open `https://<service>.onrender.com/health`. It should report healthy.

## 3. Frontend (Vercel)

1. Vercel -> Add New Project -> import the repo.
2. Set **Root Directory** to `frontend`.
3. Environment variables:
   - `NEXT_PUBLIC_API_URL` = `https://<service>.onrender.com` (no trailing slash)
   - `NEXT_PUBLIC_SITE_URL` = your Vercel URL
4. Deploy, then put the Vercel URL into `CORS_ORIGIN` on Render and redeploy the backend.

## Before going public

- Rotate the Google API key that was committed earlier (it is still in git history). Never reuse it.
- Do not run `db:seed` with the default test passwords on a public database.
- `NEXT_PUBLIC_*` values are baked in at build time: change them, then redeploy the frontend.
