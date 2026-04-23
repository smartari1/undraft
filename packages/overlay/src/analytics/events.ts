export interface AnalyticsEvent {
  type: 'session_start' | 'session_end' | 'heartbeat' | 'interaction';
  timestamp: number;
  sessionId: string;
  visitorId: string;
  viewerName?: string;
  data: {
    scrollDepth?: number;
    maxScrollDepth?: number;
    visibleElements?: string[];
    focusTimeMs?: number;
    durationMs?: number;
    eventType?: string;
    targetSelector?: string;
    coordinates?: { x: number; y: number };
  };
}

export function createSessionId(): string {
  return crypto.randomUUID();
}

export function getOrCreateVisitorId(): string {
  const key = 'undraft_visitor_id';
  try {
    let id = localStorage.getItem(key);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}
