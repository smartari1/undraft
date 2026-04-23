export interface AnalyticsSummary {
  totalViews: number;
  uniqueVisitors: number;
  avgDurationMs: number;
  avgScrollDepth: number;
  totalInteractions: number;
  viewsByDay: Array<{ date: string; views: number }>;
  topViewers: Array<{ name: string; views: number; totalTimeMs: number }>;
  topElements: Array<{ selector: string; clicks: number }>;
}

export interface SessionSummary {
  id: string;
  visitorId: string;
  viewerName: string | null;
  startedAt: string;
  durationMs: number | null;
  maxScrollDepth: number | null;
  interactionCount: number;
}

export interface HeatmapPoint {
  x: number;
  y: number;
  selector: string;
  count: number;
}

export function computeSummary(sessions: any[], events: any[]): AnalyticsSummary {
  const totalViews = sessions.length;
  const uniqueVisitors = new Set(sessions.map((s) => s.visitorId)).size;

  const durations = sessions.filter((s) => s.durationMs).map((s) => s.durationMs);
  const avgDurationMs = durations.length > 0
    ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
    : 0;

  const scrollDepths = sessions.filter((s) => s.maxScrollDepth != null).map((s) => s.maxScrollDepth);
  const avgScrollDepth = scrollDepths.length > 0
    ? scrollDepths.reduce((a, b) => a + b, 0) / scrollDepths.length
    : 0;

  const totalInteractions = events.filter((e) => e.type === 'click').length;

  // Views by day
  const dayMap = new Map<string, number>();
  for (const s of sessions) {
    const date = new Date(s.startedAt).toISOString().split('T')[0];
    dayMap.set(date, (dayMap.get(date) || 0) + 1);
  }
  const viewsByDay = Array.from(dayMap.entries())
    .map(([date, views]) => ({ date, views }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Top viewers
  const viewerMap = new Map<string, { views: number; totalTimeMs: number }>();
  for (const s of sessions) {
    const name = s.viewerName || `Anonymous (${s.visitorId.slice(0, 6)})`;
    const existing = viewerMap.get(name) || { views: 0, totalTimeMs: 0 };
    existing.views++;
    existing.totalTimeMs += s.durationMs || 0;
    viewerMap.set(name, existing);
  }
  const topViewers = Array.from(viewerMap.entries())
    .map(([name, data]) => ({ name, ...data }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 10);

  // Top elements
  const clickMap = new Map<string, number>();
  for (const e of events) {
    if (e.type === 'click' && e.targetSelector) {
      clickMap.set(e.targetSelector, (clickMap.get(e.targetSelector) || 0) + 1);
    }
  }
  const topElements = Array.from(clickMap.entries())
    .map(([selector, clicks]) => ({ selector, clicks }))
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 10);

  return {
    totalViews,
    uniqueVisitors,
    avgDurationMs,
    avgScrollDepth,
    totalInteractions,
    viewsByDay,
    topViewers,
    topElements,
  };
}

export function computeHeatmap(events: any[]): HeatmapPoint[] {
  const pointMap = new Map<string, { x: number; y: number; count: number }>();

  for (const e of events) {
    if (e.type === 'click' && e.coordinates && e.targetSelector) {
      const key = e.targetSelector;
      const existing = pointMap.get(key);
      if (existing) {
        existing.count++;
      } else {
        pointMap.set(key, { x: e.coordinates.x, y: e.coordinates.y, count: 1 });
      }
    }
  }

  return Array.from(pointMap.entries()).map(([selector, data]) => ({
    selector,
    ...data,
  }));
}
