import type { AnalyticsEvent } from './events.js';

export class HeartbeatTracker {
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private focused = true;
  private focusStart = Date.now();
  private totalFocusMs = 0;
  private maxScrollDepth = 0;

  constructor(
    private sessionId: string,
    private visitorId: string,
    private onHeartbeat: (event: AnalyticsEvent) => void
  ) {
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
    this.handleScroll = this.handleScroll.bind(this);
  }

  start(): void {
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('scroll', this.handleScroll, { passive: true });

    this.intervalId = setInterval(() => {
      if (this.focused) {
        this.totalFocusMs += Date.now() - this.focusStart;
        this.focusStart = Date.now();
      }

      this.onHeartbeat({
        type: 'heartbeat',
        timestamp: Date.now(),
        sessionId: this.sessionId,
        visitorId: this.visitorId,
        data: {
          scrollDepth: this.maxScrollDepth,
          focusTimeMs: this.totalFocusMs,
          visibleElements: this.getVisibleElements(),
        },
      });
    }, 5000);
  }

  stop(): void {
    if (this.intervalId) clearInterval(this.intervalId);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('scroll', this.handleScroll);
  }

  private handleVisibilityChange(): void {
    if (document.hidden) {
      if (this.focused) {
        this.totalFocusMs += Date.now() - this.focusStart;
      }
      this.focused = false;
    } else {
      this.focused = true;
      this.focusStart = Date.now();
    }
  }

  private handleScroll(): void {
    const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollHeight > 0) {
      const depth = window.scrollY / scrollHeight;
      this.maxScrollDepth = Math.max(this.maxScrollDepth, Math.min(depth, 1));
    }
  }

  private getVisibleElements(): string[] {
    const elements = document.querySelectorAll('[data-f-id]');
    const visible: string[] = [];

    for (const el of elements) {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        const fId = el.getAttribute('data-f-id');
        if (fId) visible.push(fId);
      }
    }

    return visible;
  }

  getStats() {
    return {
      totalFocusMs: this.totalFocusMs,
      maxScrollDepth: this.maxScrollDepth,
    };
  }
}
