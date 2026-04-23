type WebSocketClient = {
  socket: any;
  userId: string;
  userName: string;
};

const rooms = new Map<string, Set<WebSocketClient>>();

export function joinRoom(projectId: string, client: WebSocketClient): void {
  if (!rooms.has(projectId)) {
    rooms.set(projectId, new Set());
  }
  rooms.get(projectId)!.add(client);
}

export function leaveRoom(projectId: string, client: WebSocketClient): void {
  rooms.get(projectId)?.delete(client);
  if (rooms.get(projectId)?.size === 0) {
    rooms.delete(projectId);
  }
}

export function broadcastToRoom(projectId: string, event: string, data: any, exclude?: WebSocketClient): void {
  const room = rooms.get(projectId);
  if (!room) return;

  const message = JSON.stringify({ event, data });

  for (const client of room) {
    if (client === exclude) continue;
    try {
      client.socket.send(message);
    } catch {
      // Client disconnected
      room.delete(client);
    }
  }
}

export function getRoomMembers(projectId: string): Array<{ userId: string; userName: string }> {
  const room = rooms.get(projectId);
  if (!room) return [];
  return Array.from(room).map((c) => ({ userId: c.userId, userName: c.userName }));
}
