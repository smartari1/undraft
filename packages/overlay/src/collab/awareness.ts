import type { CollabClient } from './yjs.js';

export interface AwareUser {
  userId: string;
  userName: string;
  cursor?: { x: number; y: number };
  lastActive: number;
}

export class AwarenessManager {
  private users = new Map<string, AwareUser>();
  private onUpdate: (users: AwareUser[]) => void;

  constructor(
    private client: CollabClient,
    onUpdate: (users: AwareUser[]) => void
  ) {
    this.onUpdate = onUpdate;

    client.on((event, data) => {
      if (event === 'awareness:update') {
        this.users.set(data.userId, {
          ...data,
          lastActive: Date.now(),
        });
        this.notify();
      }

      if (event === 'awareness:leave') {
        this.users.delete(data.userId);
        this.notify();
      }
    });
  }

  updateCursor(x: number, y: number): void {
    this.client.send('awareness:update', { cursor: { x, y } });
  }

  getActiveUsers(): AwareUser[] {
    const cutoff = Date.now() - 30000; // 30s stale threshold
    return Array.from(this.users.values()).filter(
      (u) => u.lastActive > cutoff
    );
  }

  private notify(): void {
    this.onUpdate(this.getActiveUsers());
  }
}
