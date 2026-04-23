import { Hono } from 'hono';
import { requireAuth, type AuthUser } from '../middleware/auth.js';
import { computeSummary, computeHeatmap } from '../services/analytics.js';

type AnalyticsEnv = {
  Variables: {
    user: AuthUser;
    getSession: (hash: string) => Promise<AuthUser | null>;
    getProjectBySlug: (slug: string) => Promise<{ id: string; ownerId: string } | null>;
    ingestEvents: (projectId: string, events: any[]) => Promise<void>;
    getViewSessions: (projectId: string) => Promise<any[]>;
    getAnalyticsEvents: (projectId: string) => Promise<any[]>;
  };
};

const analytics = new Hono<AnalyticsEnv>();

// Batch event ingestion (no auth required - comes from viewers)
analytics.post('/events', async (c) => {
  const slug = c.req.param('slug')!;
  const getProjectBySlug = c.get('getProjectBySlug');
  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);

  const { events } = await c.req.json<{ events: any[] }>();
  if (!events || !Array.isArray(events)) {
    return c.json({ error: 'Events array required' }, 400);
  }

  const ingestEvents = c.get('ingestEvents');
  await ingestEvents(project.id, events);

  return c.json({ ok: true, count: events.length });
});

// Get analytics summary (auth required - project owner only)
analytics.get('/summary', requireAuth, async (c) => {
  const slug = c.req.param('slug')!;
  const user = c.get('user');
  const getProjectBySlug = c.get('getProjectBySlug');

  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);
  if (project.ownerId !== user.id) return c.json({ error: 'Forbidden' }, 403);

  const getViewSessions = c.get('getViewSessions');
  const getAnalyticsEvents = c.get('getAnalyticsEvents');

  const [sessions, events] = await Promise.all([
    getViewSessions(project.id),
    getAnalyticsEvents(project.id),
  ]);

  const summary = computeSummary(sessions, events);

  return c.json({ summary });
});

// Get session list
analytics.get('/sessions', requireAuth, async (c) => {
  const slug = c.req.param('slug')!;
  const user = c.get('user');
  const getProjectBySlug = c.get('getProjectBySlug');

  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);
  if (project.ownerId !== user.id) return c.json({ error: 'Forbidden' }, 403);

  const getViewSessions = c.get('getViewSessions');
  const sessions = await getViewSessions(project.id);

  return c.json({ sessions });
});

// Get heatmap data
analytics.get('/heatmap', requireAuth, async (c) => {
  const slug = c.req.param('slug')!;
  const user = c.get('user');
  const getProjectBySlug = c.get('getProjectBySlug');

  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);
  if (project.ownerId !== user.id) return c.json({ error: 'Forbidden' }, 403);

  const getAnalyticsEvents = c.get('getAnalyticsEvents');
  const events = await getAnalyticsEvents(project.id);

  const heatmap = computeHeatmap(events);

  return c.json({ heatmap });
});

export { analytics };
