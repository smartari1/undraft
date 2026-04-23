import { describe, it, expect } from 'vitest';
import { Hono } from 'hono';
import { projects, type Project } from '../../src/routes/projects.js';
import { hashToken } from '../../src/services/auth.js';
import { SESSION_COOKIE } from '../../src/middleware/auth.js';
import { unlimitedQuotaChecker } from '../../src/quotas/checker.js';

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
  const store: Project[] = [];
  const app = new Hono();

  // Inject mock dependencies
  app.use('*', async (c, next) => {
    c.set('getSession' as any, async (hash: string) => {
      if (hash === testTokenHash) return testUser;
      return null;
    });
    c.set('quotaChecker' as any, unlimitedQuotaChecker);
    c.set('createProject' as any, async (data: any) => {
      const project: Project = {
        id: `proj-${store.length + 1}`,
        ownerId: data.ownerId,
        name: data.name,
        slug: data.slug,
        description: data.description || null,
        liveVersionId: null,
        visibility: 'public',
        allowedEmails: [],
        settings: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      store.push(project);
      return project;
    });
    c.set('listProjects' as any, async (ownerId: string) =>
      store.filter((p) => p.ownerId === ownerId)
    );
    c.set('getProjectBySlug' as any, async (slug: string) =>
      store.find((p) => p.slug === slug) || null
    );
    c.set('updateProject' as any, async (id: string, data: any) => {
      const project = store.find((p) => p.id === id)!;
      if (data.name) project.name = data.name;
      if (data.slug) project.slug = data.slug;
      if (data.description !== undefined) project.description = data.description;
      return project;
    });
    c.set('deleteProject' as any, async (id: string) => {
      const idx = store.findIndex((p) => p.id === id);
      if (idx >= 0) store.splice(idx, 1);
    });
    c.set('isSlugAvailable' as any, async (slug: string) =>
      !store.some((p) => p.slug === slug)
    );
    c.set('isSlugAvailableExcluding' as any, async (slug: string, excludeProjectId: string) =>
      !store.some((p) => p.slug === slug && p.id !== excludeProjectId)
    );
    c.set('countUserProjects' as any, async (ownerId: string) =>
      store.filter((p) => p.ownerId === ownerId).length
    );
    await next();
  });

  app.route('/projects', projects);
  return { app, store };
}

function authHeaders() {
  return { Cookie: `${SESSION_COOKIE}=${testToken}` };
}

describe('Project CRUD', () => {
  it('POST /projects creates a new project', async () => {
    const { app } = createApp();
    const res = await app.request('/projects', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'My Cool Project' }),
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.project.name).toBe('My Cool Project');
    expect(body.project.slug).toBe('my-cool-project');
  });

  it('POST /projects returns 400 without name', async () => {
    const { app } = createApp();
    const res = await app.request('/projects', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '' }),
    });

    expect(res.status).toBe(400);
  });

  it('POST /projects returns 401 without auth', async () => {
    const { app } = createApp();
    const res = await app.request('/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test' }),
    });

    expect(res.status).toBe(401);
  });

  it('GET /projects lists user projects', async () => {
    const { app } = createApp();

    // Create two projects
    await app.request('/projects', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Project 1' }),
    });
    await app.request('/projects', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Project 2' }),
    });

    const res = await app.request('/projects', { headers: authHeaders() });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.projects).toHaveLength(2);
  });

  it('GET /projects/:slug returns project', async () => {
    const { app } = createApp();

    await app.request('/projects', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'My Project' }),
    });

    const res = await app.request('/projects/my-project', { headers: authHeaders() });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.project.name).toBe('My Project');
  });

  it('GET /projects/:slug returns 404 for missing', async () => {
    const { app } = createApp();
    const res = await app.request('/projects/nonexistent', { headers: authHeaders() });
    expect(res.status).toBe(404);
  });

  it('PATCH /projects/:slug updates project name and slug', async () => {
    const { app } = createApp();

    await app.request('/projects', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Original' }),
    });

    const res = await app.request('/projects/original', {
      method: 'PATCH',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Updated' }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.project.name).toBe('Updated');
    expect(body.project.slug).toBe('updated');
  });

  it('PATCH /projects/:slug appends suffix when new slug conflicts', async () => {
    const { app } = createApp();

    // Create two projects
    await app.request('/projects', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Target Name' }),
    });
    await app.request('/projects', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Other Project' }),
    });

    // Rename "Other Project" to "Target Name" — slug "target-name" is taken
    const res = await app.request('/projects/other-project', {
      method: 'PATCH',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Target Name' }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.project.name).toBe('Target Name');
    // Slug should start with "target-name-" and have a random suffix
    expect(body.project.slug).toMatch(/^target-name-[a-f0-9]{6}$/);
  });

  it('PATCH /projects/:slug keeps slug when name normalizes to same slug', async () => {
    const { app } = createApp();

    await app.request('/projects', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'My Project' }),
    });

    // Change capitalization only — slug stays the same
    const res = await app.request('/projects/my-project', {
      method: 'PATCH',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'MY PROJECT' }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.project.name).toBe('MY PROJECT');
    expect(body.project.slug).toBe('my-project');
  });

  it('DELETE /projects/:slug deletes project', async () => {
    const { app } = createApp();

    await app.request('/projects', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'To Delete' }),
    });

    const delRes = await app.request('/projects/to-delete', {
      method: 'DELETE',
      headers: authHeaders(),
    });
    expect(delRes.status).toBe(200);

    const getRes = await app.request('/projects/to-delete', { headers: authHeaders() });
    expect(getRes.status).toBe(404);
  });
});
