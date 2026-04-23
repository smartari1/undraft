import { describe, it, expect } from 'vitest';
import { Hono } from 'hono';
import { serve } from '../../src/routes/serve.js';
import { hashToken } from '../../src/services/auth.js';
import { SESSION_COOKIE } from '../../src/middleware/auth.js';

// --- Test fixtures ---

const ownerUser = {
  id: 'owner-1',
  email: 'owner@example.com',
  name: 'Owner',
  avatarUrl: null,
  plan: 'free',
};

const allowedUser = {
  id: 'allowed-1',
  email: 'allowed@example.com',
  name: 'Allowed User',
  avatarUrl: null,
  plan: 'free',
};

const randomUser = {
  id: 'random-1',
  email: 'random@example.com',
  name: 'Random User',
  avatarUrl: null,
  plan: 'free',
};

const ownerToken = 'owner-session-token-abc123def456ghi789jkl012mno345pqr';
const ownerTokenHash = hashToken(ownerToken);

const allowedToken = 'allowed-session-token-abc123def456ghi789jkl012mno345pq';
const allowedTokenHash = hashToken(allowedToken);

const randomToken = 'random-session-token-abc123def456ghi789jkl012mno345pqr';
const randomTokenHash = hashToken(randomToken);

const sampleHtml = `<!DOCTYPE html><html><head><title>Test</title></head><body><h1>Hello</h1></body></html>`;

function makeProject(overrides: Partial<{
  id: string;
  name: string;
  ownerId: string;
  slug: string;
  visibility: string;
  allowedEmails: string[];
  settings: Record<string, unknown>;
  liveVersionId: string | null;
}> = {}) {
  return {
    id: 'proj-1',
    name: 'Test Project',
    ownerId: 'owner-1',
    slug: 'test-project',
    visibility: 'public',
    allowedEmails: [] as string[],
    settings: {} as Record<string, unknown>,
    liveVersionId: 'ver-1',
    ...overrides,
  };
}

function createApp(project: ReturnType<typeof makeProject> | null = makeProject()) {
  const app = new Hono();

  app.use('*', async (c, next) => {
    c.set('getSession' as any, async (hash: string) => {
      if (hash === ownerTokenHash) return ownerUser;
      if (hash === allowedTokenHash) return allowedUser;
      if (hash === randomTokenHash) return randomUser;
      return null;
    });
    c.set('getProjectBySlug' as any, async (slug: string) => {
      if (project && slug === project.slug) return project;
      return null;
    });
    c.set('getVersionFiles' as any, async (_versionId: string) => [
      { filePath: 'index.html', contentHash: 'hash-html', mimeType: 'text/html' },
    ]);
    c.set('getVersionByNumber' as any, async (_projectId: string, num: number) => ({
      id: 'ver-1',
      number: num,
    }));
    c.set('getVersionById' as any, async (_id: string) => ({
      id: 'ver-1',
      number: 1,
    }));
    c.set('storage' as any, {
      get: async (_hash: string) => ({
        data: Buffer.from(sampleHtml),
        contentType: 'text/html',
      }),
      exists: async () => true,
    });
    c.set('overlayUrl' as any, '/overlay.js');
    c.set('apiUrl' as any, '/api');
    await next();
  });

  app.route('/', serve);
  return app;
}

function authHeaders(token: string) {
  return { Cookie: `${SESSION_COOKIE}=${token}` };
}

// --- Tests ---

describe('Serve route visibility enforcement', () => {
  // 1. Public project: anyone can access (no auth needed)
  it('allows unauthenticated access to public projects', async () => {
    const app = createApp(makeProject({ visibility: 'public' }));
    const res = await app.request('/project/test-project/');

    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain('Hello');
  });

  it('allows authenticated access to public projects', async () => {
    const app = createApp(makeProject({ visibility: 'public' }));
    const res = await app.request('/project/test-project/', {
      headers: authHeaders(randomToken),
    });

    expect(res.status).toBe(200);
  });

  // 2. Restricted project: owner can access
  it('allows owner to access restricted projects', async () => {
    const app = createApp(makeProject({
      visibility: 'restricted',
      ownerId: 'owner-1',
      allowedEmails: [],
    }));
    const res = await app.request('/project/test-project/', {
      headers: authHeaders(ownerToken),
    });

    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain('Hello');
  });

  // 3. Restricted project: allowed email can access
  it('allows users with allowed email to access restricted projects', async () => {
    const app = createApp(makeProject({
      visibility: 'restricted',
      allowedEmails: ['allowed@example.com'],
    }));
    const res = await app.request('/project/test-project/', {
      headers: authHeaders(allowedToken),
    });

    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain('Hello');
  });

  // 4. Restricted project: unauthenticated user gets access denied HTML page
  it('returns HTML access-denied page for unauthenticated users on restricted projects', async () => {
    const app = createApp(makeProject({
      visibility: 'restricted',
      allowedEmails: [],
    }));
    const res = await app.request('/project/test-project/');

    expect(res.status).toBe(403);
    const text = await res.text();
    // Should be HTML, not plain text
    expect(text).toContain('<!DOCTYPE html>');
    expect(text).toContain('Access Denied');
    // Should include a sign-in link/message
    expect(text).toContain('sign in');
  });

  // 5. Restricted project: wrong email gets access denied HTML page
  it('returns HTML access-denied page for users not in allowedEmails', async () => {
    const app = createApp(makeProject({
      visibility: 'restricted',
      allowedEmails: ['allowed@example.com'],
    }));
    const res = await app.request('/project/test-project/', {
      headers: authHeaders(randomToken),
    });

    expect(res.status).toBe(403);
    const text = await res.text();
    expect(text).toContain('<!DOCTYPE html>');
    expect(text).toContain('Access Denied');
    // Should mention they don't have permission
    expect(text).toContain('permission');
  });

  // 6. Non-HTML files in restricted projects also need access control
  it('blocks non-HTML file access on restricted projects for unauthorized users', async () => {
    const app = createApp(makeProject({
      visibility: 'restricted',
      allowedEmails: [],
    }));
    const res = await app.request('/project/test-project/style.css');

    expect(res.status).toBe(403);
  });

  // 7. Restricted project: allowed via email is case-insensitive
  it('matches allowed emails case-insensitively', async () => {
    const app = createApp(makeProject({
      visibility: 'restricted',
      allowedEmails: ['ALLOWED@EXAMPLE.COM'],
    }));
    const res = await app.request('/project/test-project/', {
      headers: authHeaders(allowedToken),
    });

    expect(res.status).toBe(200);
  });

  // 8. Restricted project with viewer role: canComment is false
  it('injects canComment=false when restrictedRole is viewer', async () => {
    const app = createApp(makeProject({
      visibility: 'restricted',
      allowedEmails: ['allowed@example.com'],
      settings: { restrictedRole: 'viewer' },
    }));
    const res = await app.request('/project/test-project/', {
      headers: authHeaders(allowedToken),
    });

    expect(res.status).toBe(200);
    const text = await res.text();
    const configMatch = text.match(/window\.__UNDRAFT__=(\{[^<]+\})/);
    expect(configMatch).toBeTruthy();
    const config = JSON.parse(configMatch![1]);
    expect(config.canComment).toBe(false);
  });

  // 9. Restricted project with commenter role gets canComment=true
  it('injects canComment=true when restrictedRole is commenter', async () => {
    const app = createApp(makeProject({
      visibility: 'restricted',
      allowedEmails: ['allowed@example.com'],
      settings: { restrictedRole: 'commenter' },
    }));
    const res = await app.request('/project/test-project/', {
      headers: authHeaders(allowedToken),
    });

    expect(res.status).toBe(200);
    const text = await res.text();
    const configMatch = text.match(/window\.__UNDRAFT__=(\{[^<]+\})/);
    expect(configMatch).toBeTruthy();
    const config = JSON.parse(configMatch![1]);
    expect(config.canComment).toBe(true);
  });

  // 10. Owner always gets canComment=true
  it('injects canComment=true for owner', async () => {
    const app = createApp(makeProject({
      visibility: 'restricted',
      ownerId: 'owner-1',
    }));
    const res = await app.request('/project/test-project/', {
      headers: authHeaders(ownerToken),
    });

    expect(res.status).toBe(200);
    const text = await res.text();
    const configMatch = text.match(/window\.__UNDRAFT__=(\{[^<]+\})/);
    expect(configMatch).toBeTruthy();
    const config = JSON.parse(configMatch![1]);
    expect(config.canComment).toBe(true);
  });

  // 11. Single-file project: viewer HTML + original file both served
  it('serves single-file project (image wrapped in viewer)', async () => {
    const viewerHtml = '<!DOCTYPE html><html><head><title>photo.png</title></head><body><img src="photo.png"></body></html>';
    const app = createApp(makeProject());

    // Override DI to provide custom files and blobs for single-file project
    const singleFileApp = new Hono();
    singleFileApp.use('*', async (c, next) => {
      c.set('getSession' as any, async (hash: string) => {
        if (hash === ownerTokenHash) return ownerUser;
        return null;
      });
      c.set('getProjectBySlug' as any, async (slug: string) => {
        if (slug === 'test-project') return makeProject();
        return null;
      });
      c.set('getVersionFiles' as any, async (_versionId: string) => [
        { filePath: 'index.html', contentHash: 'hash-viewer', mimeType: 'text/html' },
        { filePath: 'photo.png', contentHash: 'hash-png', mimeType: 'image/png' },
      ]);
      c.set('getVersionByNumber' as any, async (_projectId: string, num: number) => ({
        id: 'ver-1',
        number: num,
      }));
      c.set('getVersionById' as any, async (_id: string) => ({
        id: 'ver-1',
        number: 1,
      }));
      c.set('storage' as any, {
        get: async (hash: string) => {
          if (hash === 'hash-viewer') return { data: Buffer.from(viewerHtml), contentType: 'text/html' };
          if (hash === 'hash-png') return { data: Buffer.from('fake-png-data'), contentType: 'image/png' };
          return null;
        },
        exists: async () => true,
      });
      c.set('overlayUrl' as any, '/overlay.js');
      c.set('apiUrl' as any, '/api');
      await next();
    });
    singleFileApp.route('/', serve);

    // Serve the viewer (entry point)
    const res = await singleFileApp.request('/project/test-project/');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('photo.png');
    expect(html).toContain('__UNDRAFT__'); // overlay injected

    // Serve the actual image file
    const imgRes = await singleFileApp.request('/project/test-project/photo.png');
    expect(imgRes.status).toBe(200);
    expect(imgRes.headers.get('Content-Type')).toBe('image/png');
  });

  // 12. Public project with commenter role: canComment=true even for unauthenticated
  it('injects canComment=true for unauthenticated user on public commenter project', async () => {
    const app = createApp(makeProject({ visibility: 'public' }));
    const res = await app.request('/project/test-project/');

    expect(res.status).toBe(200);
    const text = await res.text();
    const configMatch = text.match(/window\.__UNDRAFT__=(\{[^<]+\})/);
    expect(configMatch).toBeTruthy();
    const config = JSON.parse(configMatch![1]);
    expect(config.canComment).toBe(true);
    // userId should be null since not authenticated
    expect(config.userId).toBeNull();
  });

  // 13. Public project with viewer role: canComment=false
  it('injects canComment=false for public viewer project', async () => {
    const app = createApp(makeProject({ visibility: 'public', settings: { publicRole: 'viewer' } }));
    const res = await app.request('/project/test-project/');

    expect(res.status).toBe(200);
    const text = await res.text();
    const configMatch = text.match(/window\.__UNDRAFT__=(\{[^<]+\})/);
    expect(configMatch).toBeTruthy();
    const config = JSON.parse(configMatch![1]);
    expect(config.canComment).toBe(false);
  });
});
