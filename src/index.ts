import type { Env, Hono } from 'hono';

import { createProductionApp } from './production.js';

// Vercel serves the default export of the file that imports `hono`, and finds
// it by that import: the type is here for Vercel as much as for the compiler.
const app: Hono<Env> = createProductionApp(process.env);

export default app;
