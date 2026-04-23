// Lightweight WebSocket client for real-time comment sync
// Full Yjs integration will be added when we need conflict-free editing

export interface CollabConfig {
  wsUrl: string;
  projectId: string;
  userId: string;
  userName: string;
}

export type CollabEventHandler = (event: string, data: any) => void;

export class CollabClient {
  private ws: WebSocket | null = null;
  private handlers: CollabEventHandler[] = [];
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private config: CollabConfig;

  constructor(config: CollabConfig) {
    this.config = config;
  }

  connect(): void {
    const url = `${this.config.wsUrl}/ws/${this.config.projectId}`;
    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      this.send('join', {
        userId: this.config.userId,
        userName: this.config.userName,
      });
    };

    this.ws.onmessage = (event) => {
      try {
        const { event: eventName, data } = JSON.parse(event.data);
        for (const handler of this.handlers) {
          handler(eventName, data);
        }
      } catch {
        // Invalid message
      }
    };

    this.ws.onclose = () => {
      this.reconnectTimer = setTimeout(() => this.connect(), 3000);
    };
  }

  on(handler: CollabEventHandler): void {
    this.handlers.push(handler);
  }

  send(event: string, data: any): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ event, data }));
    }
  }

  disconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }
}
