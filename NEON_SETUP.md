# Cloudflare Workers + Neon

The React client sends data requests to `/api/db`. `worker/index.ts` checks an HttpOnly signed session before reading or writing. `DATABASE_URL`, `ACCESS_PASSWORD`, and `SESSION_SECRET` stay in Worker secrets and are never sent to browser code. Neon is queried over its serverless HTTP driver, which supports Cloudflare Workers. See [Cloudflare's Neon guide](https://developers.cloudflare.com/workers/databases/third-party-integrations/neon/) and [Neon's serverless driver](https://github.com/neondatabase/serverless).

## Local development

`npm run dev` uses Cloudflare's Vite plugin and `workerd`. Local secrets are in ignored `.dev.vars` (created from the ignored local `.env` in this workspace). Do not commit either file. `npm run build` builds the SPA and Worker; `npm run preview` runs that build locally.

## Cloudflare secrets and deployment

In **Cloudflare Dashboard → Workers & Pages → your Worker → Settings → Variables and Secrets**, add these as secrets:

- `DATABASE_URL`: the Neon pooled connection URL for the production branch.
- `ACCESS_PASSWORD`: the existing application login password.
- `SESSION_SECRET`: a private random string of at least 32 characters.

You can also add them with `npx wrangler secret put DATABASE_URL`, `npx wrangler secret put ACCESS_PASSWORD`, and `npx wrangler secret put SESSION_SECRET`; Wrangler prompts for each value. Set the secrets for any separate Worker environments you use as well. Match the `name` in `wrangler.jsonc` to your existing Worker if you need to keep its current `workers.dev` URL. Then deploy from the connected Cloudflare project or run `npm run deploy` after logging in with Wrangler. These changes have not been deployed.

## Neon schema and CSV import

The schema is in `migrations/001_initial_schema.sql`. CSV files belong in the ignored `csv/` directory. Import into the linked Neon branch with `npm run db:import`; the script uses a transaction and aborts if destination tables already contain rows. It creates `bonus_records` empty. Run `npm run db:check` to check row counts and reconciliation references.

The original Supabase project and its values remain intact. No production deploy is performed by these instructions.
