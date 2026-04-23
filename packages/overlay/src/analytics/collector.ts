import { getConfig } from '../lib/config.js';
import { createSessionId, getOrCreateVisitorId, type AnalyticsEvent } from './events.js';
import { HeartbeatTracker } from './heartbeat.js';

export class AnalyticsCollector {
  private sessionId: string;
  private visitorId: string;
  private eventBuffer: AnalyticsEvent[] = [];
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private heartbeat: HeartbeatTracker;

  constructor() {
    this.sessionId = createSessionId();
    this.visitorId = getOrCreateVisitorId();
    this.heartbeat = new HeartbeatTracker(
      this.sessionId,
      this.visitorId,
      (event) => this.buffer(event)
    );
  }

  start(): void {
    // Session start
    this.buffer({
      type: 'session_start',
      timestamp: Date.now(),
      sessionId: this.sessionId,
      visitorId: this.visitorId,
      data: {},
    });

    // Start heartbeat
    this.heartbeat.start();

    // Track clicks on significant elements
    document.addEventListener('click', this.handleClick, true);

    // Flush buffer every 10 seconds
    this.flushTimer = setInterval(() => this.flush(), 10000);

    // Flush on page unload
    window.addEventListener('beforeunload', () => {
      const stats = this.heartbeat.getStats();
      this.buffer({
        type: 'session_end',
        timestamp: Date.now(),
        sessionId: this.sessionId,
        visitorId: this.visitorId,
        data: {
          durationMs: stats.totalFocusMs,
          maxScrollDepth: stats.maxScrollDepth,
        },
      });
      this.flush(true);
    });
  }

  stop(): void {
    this.heartbeat.stop();
    document.removeEventListener('click', this.handleClick, true);
    if (this.flushTimer) clearInterval(this.flushTimer);
    this.flush(true);
  }

  private handleClick = (e: MouseEvent): void => {
    const target = e.target as HTMLElement;
    const fId = target.closest('[data-f-id]')?.getAttribute('data-f-id');
    if (!fId) return;

    this.buffer({
      type: 'interaction',
      timestamp: Date.now(),
      sessionId: this.sessionId,
      visitorId: this.visitorId,
      data: {
        eventType: 'click',
        targetSelector: `[data-f-id="${fId}"]`,
        coordinates: { x: e.clientX, y: e.clientY },
      },
    });
  };

  private buffer(event: AnalyticsEvent): void {
    this.eventBuffer.push(event);
  }

  private flush(beacon = false): void {
    if (this.eventBuffer.length === 0) return;

    const events = [...this.eventBuffer];
    this.eventBuffer = [];

    const config = getConfig();
    const url = `${config.apiUrl}/projects/${config.projectSlug}/analytics/events`;
    const body = JSON.stringify({ events });

    if (beacon && navigator.sendBeacon) {
      navigator.sendBeacon(url, body);
    } else {
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => {
        // Re-buffer on failure
        this.eventBuffer.push(...events);
      });
    }
  }
}
