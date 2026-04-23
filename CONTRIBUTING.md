# Contributing to Undraft

Thanks for your interest. This document covers what belongs in the open-source core vs. our hosted cloud product, and how we keep the two in sync.

## Open-source vs. cloud

Undraft is open-core. The public repo is the **core platform** under Apache 2.0. The hosted product (undraft.page) layers billing, plan-tier quotas, admin tools, and marketing on top of the core in a private repo.

### What lives in OSS

- Core collaboration: projects, versioning, sharing, comments, text editing
- Storage (local filesystem and GCS adapters)
- Generic OAuth auth (bring-your-own Google client)
- Personal API keys and the public REST API at `/api/v1/*`
- The `undraft` CLI
- Analytics collection (data stays in the self-hosted DB)
- Undraft branding (logo, chrome, favicon)

### What lives in cloud (not accepted as contributions here)

- Billing, pricing, subscriptions, PayPal/Stripe integrations
- Plan-tier quota enforcement (free/pro/team limits)
- Admin panels for operators
- Marketing pages, pricing section, upgrade CTAs
- Product analytics pointed at the hosted service
- Multi-tenant subdomain support

### The "core product" test

When you're unsure where something belongs: *"If someone ran this codebase alone on their own server for themselves, would this feature make sense to them?"* If yes → it belongs in OSS.

## Quota extension points

The OSS core is quota-unaware by default (unlimited). Cloud implements quotas by overriding a `QuotaChecker` interface defined in `packages/api/src/quotas/checker.ts`. If you're adding a feature that could be limited by plan on the hosted product:

- Add a method to the `QuotaChecker` interface
- Provide a default "unlimited" implementation in OSS (returns `{ ok: true }`)
- The cloud deployment overrides with plan-aware logic

Never embed plan logic directly in route handlers or services in OSS.

## Getting set up

See `README.md` for local dev setup.

```bash
pnpm install
cp .env.example .env  # fill in values
pnpm db:migrate
pnpm dev
pnpm test
```

## Before opening a PR

- `pnpm test` passes
- `pnpm typecheck` is clean
- Your feature works end-to-end on a fresh self-host (no reliance on billing/plan services)
- No imports from `packages/cloud/` in OSS code
- No references to `paypal`, `stripe`, `plan-limits`, `subscriptions`, `admin` in OSS code
- Commits are logically grouped with clear messages

## Reporting bugs and proposing features

Open an issue first for larger changes — we'd rather discuss direction before you write code than reject work after.

## Code of conduct

Be kind. Assume good faith. No harassment, hate speech, or personal attacks. Maintainers reserve the right to remove content and ban users who don't follow this.

## License

By contributing, you agree your contributions will be licensed under the Apache License 2.0.
