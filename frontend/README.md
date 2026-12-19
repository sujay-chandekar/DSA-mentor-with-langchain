# DSA Mentor frontend

This Next.js app calls the FastAPI backend using `NEXT_PUBLIC_API_URL`.

## Local development

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

By default, development requests use `http://localhost:8000`. Set
`NEXT_PUBLIC_API_URL` in `.env.local` if the backend runs at a different
address.

## Deployment

Set `NEXT_PUBLIC_API_URL` to the backend's public HTTPS origin in the frontend
host's environment settings **before building**. This variable is included in
the browser bundle, so it must only contain the public API URL, never a secret.

The backend must allow the deployed frontend origin in its
`BACKEND_CORS_ORIGINS` setting. Keep `GOOGLE_API_KEY` only in the backend
host's secret settings; it must never be added to this frontend project.
