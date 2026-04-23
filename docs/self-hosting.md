# Self-hosting Undraft

## Requirements

- Node.js 22+ and pnpm (`corepack enable`)
- Postgres 16+
- (Optional) A Google Cloud project with OAuth credentials

## Quickstart (docker-compose)

```bash
cp .env.example .env
# Fill in at minimum: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, DATABASE_PASSWORD
docker compose up -d
# Wait ~15s for db healthcheck, then:
docker compose exec api pnpm db:migrate
# Open http://localhost:3001
```

## Manual setup

```bash
pnpm install
createdb undraft     # or use your own Postgres
pnpm db:migrate
pnpm dev
```

## Google OAuth

1. Go to https://console.cloud.google.com/apis/credentials
2. Create OAuth 2.0 Client ID → Web application
3. Authorized redirect URI: `<your-url>/api/auth/google/callback`
4. Copy client ID + secret into `.env`

## Storage

- `STORAGE_TYPE=local`: files go under `STORAGE_PATH` on disk. Simplest.
- `STORAGE_TYPE=gcs`: requires `GCS_BUCKET` + GCP Application Default Credentials.

## CLI

Point the CLI at your instance:

```bash
export UNDRAFT_API_URL=https://your-undraft-instance.example.com
npm i -g undraft
undraft login
undraft publish ./my-site/
```
