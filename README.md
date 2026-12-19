# DSA Mentor

DSA Mentor is a Next.js chat frontend backed by a FastAPI agent that uses
Google Gemini.

## Requirements

- Python 3.10 or newer
- Node.js 20 or newer
- A Google AI Studio API key

## Local development

Configure the backend:

```powershell
Copy-Item backend\.env.example backend\.env
# Edit backend\.env and set GOOGLE_API_KEY to your own key.
python -m venv backend\venv
backend\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

Run the API from the repository root:

```powershell
backend\venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload --host 0.0.0.0 --port 8000
```

In another terminal, configure and run the frontend:

```powershell
Copy-Item frontend\.env.example frontend\.env.local
Set-Location frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

## Deploying the frontend and backend

Deploy the backend and frontend as separate services. Set environment variables
in each hosting provider's project/service settings; do not commit real `.env`
files.

### Backend service

- Service root: `backend`
- Install command: `pip install -r requirements.txt`
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Health check endpoint: `GET /health` (returns `{"status":"ok"}`)
- `GOOGLE_API_KEY`: required secret from Google AI Studio. Never use a
  `NEXT_PUBLIC_` prefix for this key.
- `BACKEND_CORS_ORIGINS`: comma-separated allowed frontend origins, for example
  `https://your-frontend.example.com`. Include the scheme and omit trailing
  slashes.

### Frontend service

- Service root: `frontend`
- Build command: `npm run build`
- Start command: `npm run start` (for a Node.js/Next.js host)
- `NEXT_PUBLIC_API_URL`: backend's public HTTPS origin, for example
  `https://your-backend.example.com`, with no trailing slash. This is public
  configuration and is embedded in the frontend build, so set it before
  building/redeploying the frontend.

After both services are deployed, set `BACKEND_CORS_ORIGINS` to the exact
frontend origin and redeploy/restart the backend. Then set
`NEXT_PUBLIC_API_URL` to the backend's public origin and rebuild/redeploy the
frontend. The frontend defaults to localhost only in development; a production
build without the backend URL will show a configuration error when a chat
request is attempted.

The two-input testing limit is stored in each browser's local storage. It is
for UI testing only and is not server-side enforcement; users can bypass it by
clearing browser storage or calling the API directly.
