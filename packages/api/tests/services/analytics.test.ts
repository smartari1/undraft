import { describe, it, expect } from 'vitest';
import { computeSummary, computeHeatmap } from '../../src/services/analytics.js';

describe('Analytics Service', () => {
  const sessions = [
    { visitorId: 'v1', viewerName: 'Alice', startedAt: '2026-02-09T10:00:00Z', durationMs: 120000, maxScrollDepth: 0.8, interactionCount: 5 },
    { visitorId: 'v2', viewerName: null, startedAt: '2026-02-09T11:00:00Z', durationMs: 60000, maxScrollDepth: 0.4, interactionCount: 2 },
    { visitorId: 'v1', viewerName: 'Alice', startedAt: '2026-02-08T10:00:00Z', durationMs: 180000, maxScrollDepth: 1.0, interactionCount: 8 },
  ];

  const events = [
    { type: 'click', targetSelector: '[data-f-id="btn-1"]', coordinates: { x: 100, y: 200 } },
    { type: 'click', targetSelector: '[data-f-id="btn-1"]', coordinates: { x: 105, y: 205 } },
    { type: 'click', targetSelector: '[data-f-id="link-1"]', coordinates: { x: 300, y: 400 } },
    { type: 'heartbeat', targetSelector: null, coordinates: null },
  ];

  describe('computeSummary', () => {
    it('computes total views', () => {
      const summary = computeSummary(sessions, events);
      expect(summary.totalViews).toBe(3);
    });

    it('computes unique visitors', () => {
      const summary = computeSummary(sessions, events);
      expect(summary.uniqueVisitors).toBe(2);
    });

    it('computes average duration', () => {
      const summary = computeSummary(sessions, events);
      expect(summary.avgDurationMs).toBe(120000);
    });

    it('computes average scroll depth', () => {
      const summary = computeSummary(sessions, events);
      expect(summary.avgScrollDepth).toBeCloseTo(0.733, 1);
    });

    it('computes total interactions (clicks only)', () => {
      const summary = computeSummary(sessions, events);
      expect(summary.totalInteractions).toBe(3);
    });

    it('groups views by day', () => {
      const summary = computeSummary(sessions, events);
      expect(summary.viewsByDay).toHaveLength(2);
    });

    it('ranks top viewers', () => {
      const summary = computeSummary(sessions, events);
      expect(summary.topViewers[0].name).toBe('Alice');
      expect(summary.topViewers[0].views).toBe(2);
    });

    it('ranks top elements', () => {
      const summary = computeSummary(sessions, events);
      expect(summary.topElements[0].selector).toBe('[data-f-id="btn-1"]');
      expect(summary.topElements[0].clicks).toBe(2);
    });

    it('handles empty data', () => {
      const summary = computeSummary([], []);
      expect(summary.totalViews).toBe(0);
      expect(summary.uniqueVisitors).toBe(0);
      expect(summary.avgDurationMs).toBe(0);
    });
  });

  describe('computeHeatmap', () => {
    it('aggregates click positions by selector', () => {
      const heatmap = computeHeatmap(events);
      expect(heatmap.find((p) => p.selector === '[data-f-id="btn-1"]')?.count).toBe(2);
    });

    it('excludes non-click events', () => {
      const heatmap = computeHeatmap(events);
      expect(heatmap.every((p) => p.count > 0)).toBe(true);
    });
  });
});
