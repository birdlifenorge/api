import type { ExecutionContext } from 'hono';

import { createProductionApp, type ProductionEnv } from './production.js';

/** The part of Cloudflare's Cache API the entry uses. */
declare const caches: {
  default: {
    match(request: Request): Promise<Response | undefined>;
    put(request: Request, response: Response): Promise<void>;
  };
};

let app: ReturnType<typeof createProductionApp> | undefined;

/**
 * The entry Cloudflare Workers serves. A Worker answers before Cloudflare's
 * cache, so it keeps a public answer in the cache itself for as long as its
 * `Cache-Control` allows, and serves it from there.
 */
export default {
  async fetch(
    request: Request,
    env: ProductionEnv,
    ctx: ExecutionContext
  ): Promise<Response> {
    app ??= createProductionApp(env);
    if (request.method !== 'GET') return app.fetch(request, env, ctx);

    const cache = caches.default;
    const cached = await cache.match(request);
    if (cached) return cached;

    const response = await app.fetch(request, env, ctx);
    const cacheControl = response.headers.get('Cache-Control') ?? '';
    // Redirects too: `current` answers with one, and it is asked most.
    if (response.status < 400 && /\bpublic\b/.test(cacheControl)) {
      ctx.waitUntil(cache.put(request, response.clone()));
    }
    return response;
  },
};
