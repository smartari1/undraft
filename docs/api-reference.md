# Undraft API Reference

The Undraft public API lets you push projects programmatically and get back a shareable URL. All endpoints live under `https://undraft.page/api/v1`.

## Authentication

All requests use an API key in the `Authorization` header:

```
Authorization: Bearer undraft_<your-key>
```

Create and revoke keys at **Dashboard → API keys**. Keys are shown exactly once at creation — save them immediately.

```bash
curl https://undraft.page/api/v1/whoami -H "Authorization: Bearer $UNDRAFT_KEY"
# {"id":"...","email":"you@example.com","name":"You","plan":"free"}
```

## Push a project (one-shot)

```
POST /api/v1/projects
Content-Type: multipart/form-data
```

The simplest way to publish something. Creates a new project, or — if you pass a `slug` you already own — adds a new version to it.

### Fields

| Field   | Type            | Notes                                                                                   |
|---------|-----------------|-----------------------------------------------------------------------------------------|
| `file`  | file (optional) | A `.zip` bundle, or a single HTML/asset file.                                            |
| `html`  | string (optional) | Raw HTML shortcut — becomes `index.html`. Use this or `file`, not both.                |
| `name`  | string (optional) | Display name; defaults to `"Untitled"`. Slug derived from this if `slug` isn't set.     |
| `slug`  | string (optional) | Desired slug. If taken by another user → `409`. If owned by you → pushes a new version. |
| `title` | string (optional) | Version title (defaults to `Version N`).                                                |

### Example — raw HTML

```bash
curl -X POST https://undraft.page/api/v1/projects \
  -H "Authorization: Bearer $UNDRAFT_KEY" \
  -F "name=Hello" \
  -F "html=<h1>hi</h1>"
```

### Example — ZIP

```bash
curl -X POST https://undraft.page/api/v1/projects \
  -H "Authorization: Bearer $UNDRAFT_KEY" \
  -F "name=My SPA" \
  -F "file=@build.zip"
```

### Example — update an existing project

```bash
curl -X POST https://undraft.page/api/v1/projects \
  -H "Authorization: Bearer $UNDRAFT_KEY" \
  -F "slug=my-spa" \
  -F "file=@build.zip"
```

### Response — `201 Created`

```json
{
  "url": "https://undraft.page/project/hello",
  "slug": "hello",
  "projectId": "...",
  "versionId": "...",
  "versionNumber": 1,
  "entryPoint": "index.html",
  "created": true
}
```

`created` is `true` when a new project was created, `false` when you pushed a version to an existing one.

## Push a new version (explicit)

```
POST /api/v1/projects/:slug/versions
```

Same body as above, minus `name` / `slug`. Returns `404` if the project doesn't exist or isn't yours.

## List your projects

```
GET /api/v1/projects
```

```json
{
  "projects": [
    {
      "id": "...",
      "slug": "hello",
      "name": "Hello",
      "url": "https://undraft.page/project/hello",
      "liveVersionId": "...",
      "visibility": "public",
      "createdAt": "...",
      "updatedAt": "..."
    }
  ]
}
```

## Get one project

```
GET /api/v1/projects/:slug
```

## Delete a project

```
DELETE /api/v1/projects/:slug
```

## Who am I

```
GET /api/v1/whoami
```

Returns `{ id, email, name, plan }`. Useful for testing that a key works.

## Errors

All errors are JSON with an `error` string and, for plan-limit / slug-conflict cases, a machine-readable `code`:

| HTTP | `code`                  | Meaning                                                      |
|------|-------------------------|--------------------------------------------------------------|
| 400  | —                       | Missing `file`/`html`, bad ZIP, invalid body.                |
| 401  | —                       | Missing, malformed, unknown, or revoked API key.             |
| 403  | `PLAN_LIMIT_PROJECTS`   | You're at your plan's project count. Includes `currentCount`, `limit`. |
| 403  | `PLAN_LIMIT_VERSIONS`   | You're at your plan's versions-per-project limit.            |
| 403  | `PLAN_LIMIT_STORAGE`    | Upload would exceed your storage quota. Includes byte counts.|
| 403  | —                       | Trying to push a version to a project you don't own.         |
| 404  | —                       | Project not found.                                           |
| 409  | `SLUG_CONFLICT`         | Slug is owned by another user.                               |

## Plan limits

| Plan | Projects | Versions / project | Storage |
|------|----------|---------------------|---------|
| free | 3        | 3                   | 500 MB  |
| pro  | 25       | 10                  | 5 GB    |
| team | ∞        | ∞                   | 50 GB   |

Max upload size per request: **50 MB**.

## Notes

- URLs follow the free-tier pattern `undraft.page/project/{slug}` regardless of plan for now.
- Uploads are content-addressed by SHA-256 — re-uploading identical files doesn't double-count storage.
- Rate limiting is not currently enforced per-key; please be reasonable.
