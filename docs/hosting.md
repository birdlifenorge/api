# Hosting

Where the API runs, what in the code is tied to that, and what moving it
takes.

## Where it runs

| Part         | Runs on                                     | Where     |
| ------------ | ------------------------------------------- | --------- |
| The API      | Vercel, as one function behind Vercel's CDN | Frankfurt |
| The database | Neon, a managed PostgreSQL                  | Frankfurt |

The API also builds for Cloudflare Workers, on its free plan
(`wrangler.jsonc`). A Worker on an address of its own needs that address's
DNS on Cloudflare. The free plan gives a request 10 ms of CPU time; a
request over it fails with Cloudflare's error 1102.

Both cost little or nothing at the API's traffic, need no server to look
after, and keep the data in the EU. BirdLife Norge is a non-profit with a
small team; a host that has to be patched and watched is a cost of its own.

Most answers never reach the database. An answer says in its `Cache-Control`
header how long it holds ([`api-design.md`](api-design.md)). On Vercel the
CDN keeps it; on Workers the entry keeps it in Cloudflare's cache itself,
because a Worker answers before that cache. Cloudflare's cache works only on
an address of its own, not on `workers.dev`. The database sleeps when nothing
asks it, so the first uncached request after a quiet spell takes a few
seconds.

## What the deployment needs

| Variable                       | Holds                                                                   |
| ------------------------------ | ----------------------------------------------------------------------- |
| `DATABASE_URL`                 | The database, as a role that can only read                              |
| `PUBLISH_DATABASE_URL`         | The database, as the role that publishes ([`database.md`](database.md)) |
| `PUBLISH_TOKEN`                | The secret a publisher sends                                            |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1`, so Vercel runs the pnpm `packageManager` names; Vercel only        |

On Vercel these are environment variables, and a deployment without the
first three does not start. On Workers the first three are secrets
(`wrangler secret put`), never values in `wrangler.jsonc`, and a missing one
fails the first request with Cloudflare's error 1101. Either way a missing
value fails where it is seen, and no code falls back to another.

## What is tied to a host

The API is written to move. What knows where it runs:

| File                           | Tied to    | How                                                  |
| ------------------------------ | ---------- | ---------------------------------------------------- |
| `src/index.ts`                 | Vercel     | The entry Vercel serves, found by its `hono` import  |
| `src/worker.ts`                | Cloudflare | The entry Workers serves, and its use of the cache   |
| `wrangler.jsonc`               | Cloudflare | The Worker's name, entry and Node compatibility      |
| `src/production.ts`            | Neon       | Connects with Neon's driver, over HTTP and WebSocket |
| `scripts/import-name-lists.ts` | Neon       | Connects with the same driver                        |

Everything else is Hono, which runs on Node and on the other serverless
hosts, and Drizzle over standard PostgreSQL. The tests and `pnpm dev` run on
neither host.

## Moving it

**The API to another host:** write that host's entry beside
`src/index.ts`, around the same `createProductionApp`, set the variables there, and
point `api.birdlife.no` at it. No path, answer or header changes for a
client. Check what the new host caches: the `Cache-Control` headers are
standard, but the hour-and-a-day split between browsers and shared caches
relies on the CDN honouring `s-maxage`.

**The database to another PostgreSQL:** apply the migrations with
`pnpm db:migrate`, copy the rows with `pg_dump` and `pg_restore`, create the
two roles, and swap Neon's driver for the one that fits the new database in
the two files above. The triggers that close a published list are in the
migrations and move with them.
