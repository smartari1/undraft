import { describe, it, expect } from 'vitest';
import { Hono } from 'hono';
import { comments, type Comment } from '../../src/routes/comments.js';
import { hashToken } from '../../src/services/auth.js';
import { SESSION_COOKIE } from '../../src/middleware/auth.js';

const testUser = {
  id: 'user-1',
  email: 'test@example.com',
  name: 'Test User',
  avatarUrl: null,
  plan: 'free',
};

const testToken = 'test-session-token-abc123def456ghi789jkl012mno345pq';
const testTokenHash = hashToken(testToken);

function createApp() {
  const store: Comment[] = [];
  const app = new Hono();

  app.use('*', async (c, next) => {
    c.set('getSession' as any, async (hash: string) =>
      hash === testTokenHash ? testUser : null
    );
    c.set('getProjectBySlug' as any, async (slug: string) =>
      slug === 'test-project' ? { id: 'proj-1', ownerId: 'user-1', visibility: 'public', allowedEmails: [], settings: {} } : null
    );
    c.set('createComment' as any, async (data: any) => {
      const comment: Comment = {
        id: `comment-${store.length + 1}`,
        projectId: data.projectId,
        versionId: data.versionId || null,
        authorId: data.authorId,
        authorName: testUser.name,
        authorAvatar: null,
        body: data.body,
        parentId: data.parentId || null,
        resolved: false,
        anchor: data.anchor || null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      store.push(comment);
      return comment;
    });
    c.set('listComments' as any, async (projectId: string) =>
      store.filter((c) => c.projectId === projectId)
    );
    c.set('getComment' as any, async (id: string) =>
      store.find((c) => c.id === id) || null
    );
    c.set('updateComment' as any, async (id: string, data: any) => {
      const comment = store.find((c) => c.id === id)!;
      if (data.body) comment.body = data.body;
      if (data.resolved !== undefined) comment.resolved = data.resolved;
      return comment;
    });
    c.set('deleteComment' as any, async (id: string) => {
      const idx = store.findIndex((c) => c.id === id);
      if (idx >= 0) store.splice(idx, 1);
    });
    c.set('broadcastToRoom' as any, () => {});
    await next();
  });

  app.route('/projects/:slug/comments', comments);
  return { app, store };
}

function authHeaders() {
  return { Cookie: `${SESSION_COOKIE}=${testToken}` };
}

describe('Comment API', () => {
  it('POST creates a comment', async () => {
    const { app } = createApp();
    const res = await app.request('/projects/test-project/comments', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'Great design!' }),
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.comment.body).toBe('Great design!');
  });

  it('POST returns 400 without body', async () => {
    const { app } = createApp();
    const res = await app.request('/projects/test-project/comments', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: '' }),
    });

    expect(res.status).toBe(400);
  });

  it('GET lists comments', async () => {
    const { app } = createApp();

    await app.request('/projects/test-project/comments', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'Comment 1' }),
    });

    const res = await app.request('/projects/test-project/comments', {
      headers: authHeaders(),
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.comments).toHaveLength(1);
  });

  it('PATCH updates a comment', async () => {
    const { app } = createApp();

    await app.request('/projects/test-project/comments', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'Original' }),
    });

    const res = await app.request('/projects/test-project/comments/comment-1', {
      method: 'PATCH',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'Updated' }),
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.comment.body).toBe('Updated');
  });

  it('PATCH resolves a comment', async () => {
    const { app } = createApp();

    await app.request('/projects/test-project/comments', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'To resolve' }),
    });

    const res = await app.request('/projects/test-project/comments/comment-1', {
      method: 'PATCH',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ resolved: true }),
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.comment.resolved).toBe(true);
  });

  it('DELETE removes a comment', async () => {
    const { app } = createApp();

    await app.request('/projects/test-project/comments', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'To delete' }),
    });

    const delRes = await app.request('/projects/test-project/comments/comment-1', {
      method: 'DELETE',
      headers: authHeaders(),
    });

    expect(delRes.status).toBe(200);
  });

  it('returns 404 for missing project', async () => {
    const { app } = createApp();
    const res = await app.request('/projects/nonexistent/comments', {
      headers: authHeaders(),
    });
    expect(res.status).toBe(404);
  });
});

// --- Permission tests for access-level roles ---

const allowedUser2 = {
  id: 'allowed-2',
  email: 'allowed@example.com',
  name: 'Allowed User',
  avatarUrl: null,
  plan: 'free',
};

const allowedToken2 = 'allowed-session-token2-abc123def456ghi789jkl012mno345p';
const allowedTokenHash2 = hashToken(allowedToken2);

function createRestrictedApp(restrictedRole: 'commenter' | 'viewer' = 'commenter') {
  const store: Comment[] = [];
  const app = new Hono();

  app.use('*', async (c, next) => {
    c.set('getSession' as any, async (hash: string) => {
      if (hash === testTokenHash) return testUser;
      if (hash === allowedTokenHash2) return allowedUser2;
      return null;
    });
    c.set('getProjectBySlug' as any, async (slug: string) =>
      slug === 'test-project'
        ? {
            id: 'proj-1',
            ownerId: 'user-1',
            visibility: 'restricted',
            allowedEmails: ['allowed@example.com'],
            settings: { restrictedRole },
          }
        : null
    );
    c.set('createComment' as any, async (data: any) => {
      const comment: Comment = {
        id: `comment-${store.length + 1}`,
        projectId: data.projectId,
        versionId: data.versionId || null,
        authorId: data.authorId,
        authorName: 'Test',
        authorAvatar: null,
        body: data.body,
        parentId: data.parentId || null,
        resolved: false,
        anchor: data.anchor || null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      store.push(comment);
      return comment;
    });
    c.set('listComments' as any, async () => store);
    c.set('getComment' as any, async (id: string) => store.find((c) => c.id === id) || null);
    c.set('updateComment' as any, async (id: string, data: any) => {
      const comment = store.find((c) => c.id === id)!;
      if (data.resolved !== undefined) comment.resolved = data.resolved;
      return comment;
    });
    c.set('deleteComment' as any, async () => {});
    c.set('broadcastToRoom' as any, () => {});
    await next();
  });

  app.route('/projects/:slug/comments', comments);
  return { app, store };
}

describe('Comment API - Permission enforcement', () => {
  it('POST returns 403 when restrictedRole is viewer', async () => {
    const { app } = createRestrictedApp('viewer');
    const res = await app.request('/projects/test-project/comments', {
      method: 'POST',
      headers: { Cookie: `${SESSION_COOKIE}=${allowedToken2}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'Should be blocked' }),
    });

    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.error).toBe('Comments are disabled for this project');
  });

  it('POST allows when restrictedRole is commenter', async () => {
    const { app } = createRestrictedApp('commenter');
    const res = await app.request('/projects/test-project/comments', {
      method: 'POST',
      headers: { Cookie: `${SESSION_COOKIE}=${allowedToken2}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'I can comment!' }),
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.comment.body).toBe('I can comment!');
  });

  it('POST allows owner on restricted project', async () => {
    const { app } = createRestrictedApp();
    const res = await app.request('/projects/test-project/comments', {
      method: 'POST',
      headers: { Cookie: `${SESSION_COOKIE}=${testToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'Owner can always comment' }),
    });

    expect(res.status).toBe(201);
  });

  // GET /comments access control on restricted projects
  it('GET returns 403 for unauthenticated user on restricted project', async () => {
    const { app } = createRestrictedApp();
    const res = await app.request('/projects/test-project/comments');

    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.error).toBe('Access denied');
  });

  it('GET returns 403 for unauthorized user on restricted project', async () => {
    const randomToken = 'random-session-token-abc123def456ghi789jkl012mno345pqr';
    const randomUser = { id: 'random-1', email: 'nobody@example.com', name: 'Nobody', avatarUrl: null, plan: 'free' };

    const store: Comment[] = [];
    const app = new Hono();
    app.use('*', async (c, next) => {
      c.set('getSession' as any, async (hash: string) =>
        hash === hashToken(randomToken) ? randomUser : null
      );
      c.set('getProjectBySlug' as any, async (slug: string) =>
        slug === 'test-project'
          ? { id: 'proj-1', ownerId: 'user-1', visibility: 'restricted', allowedEmails: ['viewer@example.com'], settings: {} }
          : null
      );
      c.set('listComments' as any, async () => store);
      c.set('broadcastToRoom' as any, () => {});
      await next();
    });
    app.route('/projects/:slug/comments', comments);

    const res = await app.request('/projects/test-project/comments', {
      headers: { Cookie: `${SESSION_COOKIE}=${randomToken}` },
    });

    expect(res.status).toBe(403);
  });

  it('GET allows allowed user to read comments on restricted project', async () => {
    const { app } = createRestrictedApp();
    const res = await app.request('/projects/test-project/comments', {
      headers: { Cookie: `${SESSION_COOKIE}=${allowedToken2}` },
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.comments).toBeDefined();
  });

  it('GET allows owner to read comments on restricted project', async () => {
    const { app } = createRestrictedApp();
    const res = await app.request('/projects/test-project/comments', {
      headers: { Cookie: `${SESSION_COOKIE}=${testToken}` },
    });

    expect(res.status).toBe(200);
  });
});
