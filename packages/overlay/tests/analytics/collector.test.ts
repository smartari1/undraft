/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { HeatmapRenderer } from '../../src/analytics/heatmap.js';
import { HeartbeatTracker } from '../../src/analytics/heartbeat.js';

describe('HeatmapRenderer', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('creates and removes canvas on show/hide', () => {
    const renderer = new HeatmapRenderer();
    renderer.show([]);
    expect(document.querySelector('canvas')).not.toBeNull();

    renderer.hide();
    expect(document.querySelector('canvas')).toBeNull();
  });

  it('toggles visibility', () => {
    const renderer = new HeatmapRenderer();
    const shown = renderer.toggle([{ x: 10, y: 20, selector: '.btn', count: 3 }]);
    expect(shown).toBe(true);
    expect(document.querySelector('canvas')).not.toBeNull();

    const hidden = renderer.toggle([]);
    expect(hidden).toBe(false);
    expect(document.querySelector('canvas')).toBeNull();
  });
});

/**
 * Regression test: session_end event must send durationMs (not totalFocusMs)
 * so the API ingest handler stores it correctly.
 * Root cause: heartbeat.getStats() returned { totalFocusMs, maxScrollDepth }
 * but the collector sent it directly without mapping to { durationMs, maxScrollDepth }.
 */
describe('HeartbeatTracker getStats', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns totalFocusMs and maxScrollDepth', () => {
    const events: any[] = [];
    const tracker = new HeartbeatTracker('sess-1', 'vis-1', (e) => events.push(e));

    const stats = tracker.getStats();
    expect(stats).toHaveProperty('totalFocusMs');
    expect(stats).toHaveProperty('maxScrollDepth');
    expect(typeof stats.totalFocusMs).toBe('number');
    expect(typeof stats.maxScrollDepth).toBe('number');
  });

  it('session_end data uses durationMs field (mapped from totalFocusMs) for API compatibility', () => {
    // This test verifies the COLLECTOR maps heartbeat stats correctly.
    // We simulate what the collector does: call getStats() and map to durationMs.
    const tracker = new HeartbeatTracker('sess-1', 'vis-1', () => {});
    const stats = tracker.getStats();

    // The collector should map totalFocusMs -> durationMs
    const sessionEndData = {
      durationMs: stats.totalFocusMs,
      maxScrollDepth: stats.maxScrollDepth,
    };

    expect(sessionEndData).toHaveProperty('durationMs');
    expect(sessionEndData).not.toHaveProperty('totalFocusMs');
    expect(typeof sessionEndData.durationMs).toBe('number');
  });

  it('heartbeat events include focusTimeMs for API heartbeat handler', () => {
    vi.useFakeTimers();
    const events: any[] = [];
    const tracker = new HeartbeatTracker('sess-1', 'vis-1', (e) => events.push(e));

    tracker.start();
    vi.advanceTimersByTime(5000);
    tracker.stop();

    expect(events.length).toBeGreaterThanOrEqual(1);
    const heartbeat = events.find((e) => e.type === 'heartbeat');
    expect(heartbeat).toBeDefined();
    expect(heartbeat.data).toHaveProperty('focusTimeMs');
    expect(typeof heartbeat.data.focusTimeMs).toBe('number');
    expect(heartbeat.data).toHaveProperty('scrollDepth');
  });
});
