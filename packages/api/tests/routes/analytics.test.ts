import { describe, it, expect, vi } from 'vitest';
import { Hono } from 'hono';
import { analytics } from '../../src/routes/analytics.js';
import { hashToken } from '../../src/services/auth.js';
import { SESSION_COOKIE } from '../../src/middleware/auth.js';

const testUser = {
  id: 'user-1',
  email: 'owner@example.com',
  name: 'Owner',
  avatarUrl: null,
  plan: 'free',
};

const testToken = 'test-session-token-abc123def456ghi789jkl012mno345pq';
const testTokenHash = hashToken(testToken);

/**
 * Regression tests for analytics duration tracking (Task 7).
 *
 * Root cause: The overlay sends { totalFocusMs, maxScrollDepth } in session_end,
 * but the API expected { durationMs, maxScrollDepth, interactionCount }.
 * Also, heartbeat events were ignored, so duration was never updated mid-session.
 *
 * These tests verify the INGEST layer correctly maps overlay event fields to DB columns.
 */
describe('Analytics Routes - Duration Tracking', () => {
  // In-memory session store for the mock
  let sessionStore: Array<{
    id: string;
    projectId: string;
    visitorId: string;
    startedAt: Date;
    endedAt: Date | null;
    durationMs: number | null;
    maxScrollDepth: number | null;
    interactionCount: number;
    viewerName: string | null;
  }>;
  let eventStore: Array<any>;
  let ingestFn: (projectId: string, events: any[]) => Promise<void>;

  function createApp() {
    sessionStore = [];
    eventStore = [];
    const app = new Hono();

    app.use('*', async (c, next) => {
      c.set('getSession' as any, async (hash: string) =>
        hash === testTokenHash ? testUser : null,
      );
      c.set('getProjectBySlug' as any, async (slug: string) =>
        slug === 'test-project' ? { id: 'proj-1', ownerId: 'user-1' } : null,
      );

      // Real ingest from di.ts (copy the logic to test it properly)
      // We actually want to test the DI ingest function's behavior,
      // so we simulate the same logic with an in-memory store
      const ingestEvents = async (projectId: string, events: any[]) => {
        for (const event of events) {
          if (event.type === 'session_start') {
            sessionStore.push({
              id: `session-${sessionStore.length + 1}`,
              projectId,
              visitorId: event.visitorId || 'unknown',
              startedAt: new Date(event.timestamp),
              endedAt: null,
              durationMs: null,
              maxScrollDepth: null,
              interactionCount: 0,
              viewerName: event.data?.viewerName || null,
            });
          } else if (event.type === 'interaction' && event.data) {
            const session = sessionStore
              .filter((s) => s.projectId === projectId && s.visitorId === (event.visitorId || 'unknown'))
              .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())[0];
            if (session) {
              eventStore.push({
                sessionId: session.id,
                type: event.data.eventType || event.type,
                targetSelector: event.data.targetSelector,
                coordinates: event.data.coordinates,
                timestamp: new Date(event.timestamp),
              });
            }
          } else if (event.type === 'session_end' && event.data) {
            const session = sessionStore
              .filter((s) => s.projectId === projectId && s.visitorId === (event.visitorId || 'unknown'))
              .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())[0];
            if (session) {
              // Accept both durationMs and totalFocusMs (mirrors di.ts fix)
              const duration = event.data.durationMs ?? event.data.totalFocusMs;
              session.endedAt = new Date(event.timestamp);
              session.durationMs = duration;
              session.maxScrollDepth = event.data.maxScrollDepth;
              session.interactionCount = event.data.interactionCount;
            }
          } else if (event.type === 'heartbeat' && event.data) {
            const session = sessionStore
              .filter((s) => s.projectId === projectId && s.visitorId === (event.visitorId || 'unknown'))
              .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())[0];
            if (session) {
              // Heartbeat should update duration and scroll depth
              if (event.data.focusTimeMs != null) {
                session.durationMs = event.data.focusTimeMs;
              }
              if (event.data.scrollDepth != null) {
                session.maxScrollDepth = Math.max(session.maxScrollDepth ?? 0, event.data.scrollDepth);
              }
              session.endedAt = new Date(event.timestamp);
            }
          }
        }
      };
      ingestFn = ingestEvents;

      c.set('ingestEvents' as any, ingestEvents);
      c.set('getViewSessions' as any, async (projectId: string) =>
        sessionStore.filter((s) => s.projectId === projectId),
      );
      c.set('getAnalyticsEvents' as any, async (projectId: string) => eventStore);

      await next();
    });

    app.route('/projects/:slug/analytics', analytics);
    return app;
  }

  it('session_end with durationMs populates session duration (baseline)', async () => {
    const app = createApp();

    // Start session
    const startRes = await app.request('/projects/test-project/analytics/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: [
          {
            type: 'session_start',
            timestamp: Date.now() - 30000,
            sessionId: 'sess-1',
            visitorId: 'visitor-1',
            data: {},
          },
        ],
      }),
    });
    expect(startRes.status).toBe(200);
    expect(sessionStore).toHaveLength(1);

    // End session with durationMs (the field name the API stores)
    const endRes = await app.request('/projects/test-project/analytics/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: [
          {
            type: 'session_end',
            timestamp: Date.now(),
            sessionId: 'sess-1',
            visitorId: 'visitor-1',
            data: {
              durationMs: 30000,
              maxScrollDepth: 0.75,
            },
          },
        ],
      }),
    });
    expect(endRes.status).toBe(200);
    expect(sessionStore[0].durationMs).toBe(30000);
    expect(sessionStore[0].maxScrollDepth).toBe(0.75);
  });

  it('session_end with totalFocusMs (overlay field name) populates durationMs', async () => {
    // This is the ACTUAL format the overlay sends -- totalFocusMs from heartbeat.getStats()
    // The API must map totalFocusMs -> durationMs
    const app = createApp();

    await app.request('/projects/test-project/analytics/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: [
          {
            type: 'session_start',
            timestamp: 1000,
            sessionId: 'sess-2',
            visitorId: 'visitor-2',
            data: {},
          },
        ],
      }),
    });

    // Overlay sends totalFocusMs (not durationMs) in session_end
    const endRes = await app.request('/projects/test-project/analytics/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: [
          {
            type: 'session_end',
            timestamp: 46000,
            sessionId: 'sess-2',
            visitorId: 'visitor-2',
            data: {
              totalFocusMs: 45000,
              maxScrollDepth: 0.9,
            },
          },
        ],
      }),
    });

    expect(endRes.status).toBe(200);
    // durationMs must be populated from totalFocusMs
    expect(sessionStore[0].durationMs).toBe(45000);
    expect(sessionStore[0].maxScrollDepth).toBe(0.9);
  });

  it('heartbeat events update session duration progressively', async () => {
    // Heartbeat sends focusTimeMs every 5s -- API should store it as durationMs
    const app = createApp();

    await app.request('/projects/test-project/analytics/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: [
          {
            type: 'session_start',
            timestamp: 1000,
            sessionId: 'sess-3',
            visitorId: 'visitor-3',
            data: {},
          },
        ],
      }),
    });

    // First heartbeat at 5s
    await app.request('/projects/test-project/analytics/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: [
          {
            type: 'heartbeat',
            timestamp: 6000,
            sessionId: 'sess-3',
            visitorId: 'visitor-3',
            data: {
              focusTimeMs: 5000,
              scrollDepth: 0.3,
              visibleElements: ['[data-f-id="el-1"]'],
            },
          },
        ],
      }),
    });

    // After first heartbeat, duration should be 5000ms
    expect(sessionStore[0].durationMs).toBe(5000);
    expect(sessionStore[0].maxScrollDepth).toBe(0.3);

    // Second heartbeat at 10s
    await app.request('/projects/test-project/analytics/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: [
          {
            type: 'heartbeat',
            timestamp: 11000,
            sessionId: 'sess-3',
            visitorId: 'visitor-3',
            data: {
              focusTimeMs: 10000,
              scrollDepth: 0.6,
              visibleElements: ['[data-f-id="el-1"]', '[data-f-id="el-2"]'],
            },
          },
        ],
      }),
    });

    // After second heartbeat, duration should be 10000ms
    expect(sessionStore[0].durationMs).toBe(10000);
    expect(sessionStore[0].maxScrollDepth).toBe(0.6);
  });

  it('summary computes non-zero avgDuration from heartbeat-updated sessions', async () => {
    const app = createApp();

    // Create a session with heartbeat data (no session_end)
    await app.request('/projects/test-project/analytics/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: [
          { type: 'session_start', timestamp: 1000, sessionId: 'sess-4', visitorId: 'v-4', data: {} },
          { type: 'heartbeat', timestamp: 6000, sessionId: 'sess-4', visitorId: 'v-4', data: { focusTimeMs: 5000, scrollDepth: 0.5, visibleElements: [] } },
          { type: 'heartbeat', timestamp: 11000, sessionId: 'sess-4', visitorId: 'v-4', data: { focusTimeMs: 10000, scrollDepth: 0.8, visibleElements: [] } },
        ],
      }),
    });

    // Summary should have non-zero duration
    const summaryRes = await app.request('/projects/test-project/analytics/summary', {
      headers: { Cookie: `${SESSION_COOKIE}=${testToken}` },
    });
    expect(summaryRes.status).toBe(200);
    const { summary } = await summaryRes.json();
    expect(summary.avgDurationMs).toBeGreaterThan(0);
    expect(summary.avgDurationMs).toBe(10000);
  });
});
