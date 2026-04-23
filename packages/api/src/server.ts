import { serve } from '@hono/node-server';
import app from './index.js';

const port = parseInt(process.env.PORT || '3001');

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Undraft API running at http://localhost:${info.port}`);
});
