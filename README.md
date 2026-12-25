# NEXORA AI

NEXORA AI is a browser-based AI assistant served by a Cloudflare Worker.

**Live application:** https://nexora-ai.gamermanoj7-createnexora-ai.workers.dev/

## Current implementation

The repository contains a static HTML frontend and a Cloudflare Worker API. The Worker uses Cloudflare AI, D1 for application data, and configured authentication providers. Optional web search uses a server-side Tavily API key.

The application currently advertises a free usage allowance in its API. Paid subscriptions and payment enforcement should not be assumed to be available unless implemented and independently verified.

## Repository layout

- `public/` — browser frontend and static assets (including favicon, robots.txt and sitemap.xml)
- `src/` — Cloudflare Worker request handling and memory logic
- `migrations/` — D1 database schema migrations
- `wrangler.jsonc` — Worker, assets, AI and D1 configuration
- `.github/workflows/` — GitHub Actions deployment workflow

## Required deployment configuration

Configure secrets in the Cloudflare/GitHub deployment environment. Never commit secret values.

Server-side secrets used by the Worker include:

- `GOOGLE_CLIENT_SECRET`
- `TAVILY_API_KEY` (for web search, if enabled)
- Cloudflare deployment credentials are configured as GitHub Actions secrets:
  - `CLOUDFLARE_API_TOKEN`
  - `CLOUDFLARE_ACCOUNT_ID`

Public client configuration such as a Google OAuth client ID and Supabase publishable key is not equivalent to a server-side secret. Keep private keys and service-role credentials out of browser code and Git.

## Local development

Use a supported Node.js version and install dependencies:

```sh
npm ci
```

Run the Worker locally with Wrangler where supported:

```sh
npx wrangler dev
```

The project uses Cloudflare platform bindings. Local development may require suitable local or remote D1/AI configuration. Do not run production migrations from a local development session unless explicitly intended.

## Deployment

The GitHub Actions workflow deploys the `main` branch to Cloudflare Workers and applies configured D1 migrations. A successful deployment workflow means the deployment steps completed; it is not a substitute for application-level tests or a security audit.

Review `.github/workflows/deploy.yml` before enabling or triggering production deployment.

## Search engine files

- `https://nexora-ai.gamermanoj7-createnexora-ai.workers.dev/robots.txt`
- `https://nexora-ai.gamermanoj7-createnexora-ai.workers.dev/sitemap.xml`

Search engine submission does not guarantee indexing or ranking.

## Security notes

- Do not commit `.dev.vars`, API keys, OAuth client secrets, database credentials, access tokens, or user data.
- Rotate any credential that may have been exposed.
- Review changes and test authentication, chat, conversation history, memory, quotas and error handling before production release.

## License

This is proprietary software. All rights reserved. See [LICENSE](LICENSE) for details.
