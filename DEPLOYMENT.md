# PlaceTrack deployment guide (GitHub + Render)

## Before pushing to GitHub

1. Keep `backend/.env` local only. Commit `backend/.env.example`, never `.env`.
2. Do not commit `backend/private_uploads/`, database dumps, resumes, tokens or API keys.
3. Confirm `.gitignore` is present at the repository root.
4. Use a dedicated MongoDB Atlas database user with only the permissions PlaceTrack needs. Restrict Atlas network access where practical.

## 1. Push the project to GitHub

From the project root:

```powershell
git init
git add .
git status
git commit -m "Build PlaceTrack AI campus recruitment platform"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/PlaceTrack.git
git push -u origin main
```

If the repository already exists, do not run `git init` or add a second remote. Review `git status` before every push.

## 2. Deploy the backend on Render

Create a **Web Service** connected to the GitHub repository:

- Root Directory: `backend`
- Runtime: Node
- Build Command: `npm install`
- Start Command: `npm start`

Set these environment variables in Render (never commit their values):

| Key | Value |
|---|---|
| `MONGODB_URI` | Your MongoDB Atlas connection string |
| `JWT_SECRET` | A newly generated long random secret |
| `CLIENT_URL` | The deployed frontend origin, e.g. `https://placetrack-frontend.onrender.com` |
| `ALLOW_OFFICER_REGISTRATION` | `false` |
| `AI_PROVIDER` | `gemini`, `openai`, or `anthropic` |
| Provider API key | Set only the key for the selected provider |
| `RESUME_STORAGE_DIR` | `/var/data/private_uploads` when using a persistent disk |

Render supplies `PORT` automatically. The backend requires Node 18+.

### Persistent resume storage

The current app stores uploaded resumes on the backend filesystem. For a Render deployment, attach a persistent disk to the backend service, mount it at `/var/data`, and set `RESUME_STORAGE_DIR=/var/data/private_uploads`. Without persistent storage, resumes can disappear during redeploys or instance replacement. Keep this directory private; do not expose it as a static/public folder.

## 3. Deploy the frontend on Render

Create a **Static Site** connected to the same GitHub repository:

- Root Directory: `frontend`
- Build Command: `npm install && npm run build`
- Publish Directory: `dist`
- Environment variable: `VITE_API_URL=https://YOUR-BACKEND.onrender.com/api`

Add a rewrite rule so React Router deep links work:

- Source: `/*`
- Destination: `/index.html`
- Action: `Rewrite`

After the frontend URL is created, update the backend's `CLIENT_URL` to that exact origin and redeploy the backend.

## 4. Configure the AI provider

Choose one provider in the backend service environment variables:

- Gemini: `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, optional `GEMINI_MODEL` (recommended default: `gemini-3.5-flash-lite`).
- OpenAI: `AI_PROVIDER=openai`, `OPENAI_API_KEY`, optional `OPENAI_MODEL`.
- Anthropic: `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY`, optional `ANTHROPIC_MODEL`.

The API key must exist only in backend environment variables. AI requests may incur provider charges. The assistant sends role-authorized context to the selected provider; users should not enter passwords, API keys or unnecessary sensitive information into chat.

## 5. Verify the deployment

1. Open `https://YOUR-BACKEND.onrender.com/api/health`; expect `{ "status": "ok", "service": "PlaceTrack API" }`.
2. Open the frontend URL and register/login.
3. Test student profile, resume upload, job application and AI chat.
4. Test recruiter job creation, applicant filtering, AI applicant analysis and authorized resume download.
5. Test the officer dashboard and aggregate AI insights using an officer account created through a controlled/admin process.
6. Verify resume persistence after a backend redeploy.

## Production hardening still recommended

Before using this for real institutional hiring, add automated integration tests, robust rate limiting, audit logs, email verification/password reset, malware scanning for uploads, private object storage, retention/deletion controls, provider spend limits, and a formal privacy notice/consent flow. AI screening and chat output are advisory; humans must make all hiring decisions.
