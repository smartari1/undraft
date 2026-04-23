# undraft

Publish HTML and SPAs to shareable [undraft.page](https://undraft.page) URLs from your terminal.

```bash
# One-time
npx undraft login

# Publish anything
echo "<h1>hi</h1>" | npx undraft publish
npx undraft publish ./my-site/
npx undraft publish ./build.zip
```

Stdout is always the URL. Re-running `undraft publish` in the same directory pushes a new version to the same project.

## Install

```bash
npm i -g undraft
# or: npx undraft ...
```

## Commands

```
undraft login           # one-time auth (device code, one click in browser)
undraft logout
undraft whoami

undraft publish [path]  # main action — returns a URL
undraft list            # list your projects
undraft delete <slug>
undraft open [slug]
undraft upgrade

--json                  # machine-readable output on stdout
--verbose               # progress messages on stderr
--api-url <url>         # override (UNDRAFT_API_URL also works)
--yes                   # skip confirmations
```

## Publish behavior

`undraft publish` auto-detects what you're uploading:

- `-` or piped stdin → raw HTML
- a `.zip` file → passthrough
- a directory → archived (skips `.git`, `node_modules`, `.DS_Store`; respects `.undraftignore` or `.gitignore`)
- any other file → uploaded as-is (non-HTML gets wrapped in a viewer page)

The first publish in a directory creates a project and writes `.undraft/project` locally. Subsequent publishes from the same directory re-publish to that same project as new versions.

## Exit codes

- `0` success
- `1` generic error
- `2` not authenticated
- `3` plan limit reached
- `4` slug conflict
- `5` network / server unreachable

## Config

Global: `~/.undraft/config.json` (mode 0600).
Per-project pin: `./.undraft/project` (safe to commit if you want the whole team to publish to the same project).

## Self-hosting

The CLI defaults to the hosted cloud at `https://undraft.page`. To point it at your own Undraft instance, set `UNDRAFT_API_URL`:

```bash
export UNDRAFT_API_URL=https://undraft.my-company.internal
undraft login
undraft publish ./my-site/
```

`--api-url <url>` overrides for a single invocation. Either form also persists to `~/.undraft/config.json` so you don't need to re-set it every time after `login`.

When running against self-hosted, plan limits (exit code `3`) do not apply — the core has no awareness of paid plans. All behavior otherwise matches the hosted product.
