# Undraft CLI

Full command reference. For a terse version see `packages/cli/README.md`.

## Install

```bash
npm i -g undraft
# or without installing: npx undraft <command>
```

Requires Node 18+.

## First run

```bash
undraft login
```

This opens the [device authorization page](https://undraft.page/device) in your browser, prints an 8-character code, and polls until you click **Authorize**. The resulting API key is stored at `~/.undraft/config.json` (mode 0600) and named `CLI (YYYY-MM-DD)` on the server. You can revoke it at any time from **Dashboard → API keys**.

Flags:
- `--no-browser` — skip auto-opening; just print the URL.
- `--force` — re-authorize even if a token is already stored.

## `undraft publish [path]`

The one-shot. Returns the project URL.

### Input shapes

| You run... | CLI does... |
|---|---|
| `echo "<h1>hi</h1>" \| undraft publish` | Reads stdin as raw HTML, sends as `html` field. |
| `undraft publish -` | Same as above (explicit). |
| `undraft publish ./site/` | Archives the directory into a zip and uploads. |
| `undraft publish ./build.zip` | Uploads the zip as-is. |
| `undraft publish ./index.html` | Uploads the file; API treats HTML as `index.html`. |
| `undraft publish ./poster.png` | Uploads the file; API wraps non-HTML in a viewer page. |

### Flags

- `--slug <slug>` — create or target a specific slug. If owned by another user → exits 4 (`SLUG_CONFLICT`).
- `--name <name>` — display name for new projects (ignored when updating).
- `--title <title>` — version title (defaults to `Version N`).

### Directory archiving

When you pass a directory, the CLI builds a zip in memory. It:

- Always skips: `.git/`, `node_modules/`, `.DS_Store`, `__MACOSX/`, `.undraft/`, `Thumbs.db`.
- Respects `.undraftignore` if present (one glob per line), else `.gitignore`.
- Enforces 10 MB per-file and 50 MB total limits — matching server limits. Fails fast with a hint to use `.undraftignore` if you blow the budget.

### Per-directory state

On the first publish in a directory, the CLI writes `./.undraft/project`:

```json
{ "slug": "my-site", "projectId": "...", "apiUrl": "https://undraft.page" }
```

Every subsequent `undraft publish` (with no `--slug`) in that directory pushes a new version to the same project. Commit `./.undraft/project` if you want the whole team to publish to the same project; leave it gitignored for per-developer behavior.

### Output

- **Default**: the URL, single line on stdout. Nothing else.
  ```bash
  URL=$(undraft publish ./site/)
  ```
- **`--json`**: `{url, slug, projectId, versionId, versionNumber, entryPoint, created}`.
- **`--verbose`**: progress to stderr (`Packaging…`, `Uploading…`, `✓ Published …`), URL to stdout.

### Idempotency

The CLI generates a fresh `Idempotency-Key` per invocation and the server caches the response for 24 hours. If a network blip causes a retry (by you or the CLI itself), you won't get duplicate projects — the second call replays the first response.

## Other commands

### `undraft whoami`
Hits `/api/v1/whoami`. Prints `email` to stdout (one line). Use `--json` for the full `{id, email, name, plan}`.

### `undraft list`
Lists projects you own as a plain table. `--json` returns the full `{projects: [...]}` payload.

### `undraft delete <slug>`
Prompts for `y` confirmation unless `--yes` is passed. Removes the project entirely (versions, files, comments, analytics). Also clears `./.undraft/project` if it was pointing at this slug.

### `undraft open [slug]`
Opens the project URL in your default browser. With no slug, uses the one in `./.undraft/project`. Falls back to printing the URL if the browser can't be launched.

### `undraft upgrade`
Opens the pricing page. Shown as a next-step hint on `PLAN_LIMIT_*` errors.

### `undraft logout`
Deletes `~/.undraft/config.json`. The API key on the server is left in place — revoke it from the dashboard if needed.

## Global flags

| Flag | Effect |
|---|---|
| `--json` | Single JSON object on stdout. Errors go to stderr as text. |
| `--verbose` or `-v` | Progress messages on stderr. |
| `--api-url <url>` | Override the API base URL. `UNDRAFT_API_URL` env var also works. |
| `--yes` or `-y` | Skip confirmation prompts. |
| `--help` or `-h` | Show help. |
| `--version` or `-V` | Print version. |

## Exit codes

- `0` — success
- `1` — generic error
- `2` — not authenticated (prompt to run `undraft login`)
- `3` — plan limit hit (any `PLAN_LIMIT_*` code)
- `4` — slug conflict (`SLUG_CONFLICT`)
- `5` — network / server unreachable

These are stable and safe to branch on in scripts.

## Config files

- `~/.undraft/config.json` — global auth, mode 0600. Override location with `UNDRAFT_CONFIG_HOME`.
- `./.undraft/project` — per-directory project pin. Human-readable JSON.

## Troubleshooting

**`✗ Not authenticated`** — run `undraft login`.

**`✗ Plan limit: 3/3 projects used`** — run `undraft list`, delete an unused project with `undraft delete <slug>`, or `undraft upgrade`.

**`✗ Total size exceeds 50MB`** — add a `.undraftignore` with patterns like `dist/`, `*.log`, `build/`.

**`✗ Code expired`** on `login` — codes expire after 10 minutes. Just re-run `undraft login`.

**CLI hangs on `login`** — check that `undraft.page/device` (or your `--api-url`) is reachable, or use `--json` to get structured status. Cancel with Ctrl-C at any time.
