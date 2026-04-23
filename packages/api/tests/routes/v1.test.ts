import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Hono } from 'hono';
import { rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import JSZip from 'jszip';
import { v1 } from '../../src/routes/v1.js';
import { UploadService, type ExtractedFile } from '../../src/services/upload.js';
import { LocalStorage } from '../../src/storage/local.js';
import { generateApiKey, hashApiKey } from '../../src/services/api-keys.js';
import { unlimitedQuotaChecker } from '../../src/quotas/checker.js';

const testUser = {
  id: 'user-1',
  email: 'api@example.com',
  name: 'Api User',
  avatarUrl: null,
  plan: 'free',
};

type StoredProject = {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string | null;
  liveVersionId: string | null;
  visibility: string;
  allowedEmails: string[];
  settings: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
};

type StoredVersion = {
  id: string;
  projectId: string;
  number: number;
  title: string | null;
  source: 'upload' | 'ai_edit' | 'rollback';
  parentId: string | null;
  createdById: string;
  createdAt: Date;
  files: ExtractedFile[];
};

function createZip(files: Record<string, string>): Promise<Buffer> {
  const zip = new JSZip();
  for (const [p, c] of Object.entries(files)) zip.file(p, c);
  return zip.generateAsync({ type: 'nodebuffer' });
}

describe('v1 API (/api/v1)', () => {
  let testDir: string;
  let storage: LocalStorage;
  let uploadService: UploadService;
  let projects: StoredProject[];
  let versions: StoredVersion[];
  let apiKey: string;
  let user = { ...testUser };

  beforeEach(() => {
    testDir = join(tmpdir(), `undraft-v1-${Date.now()}-${Math.random()}`);
    storage = new LocalStorage(testDir);
    uploadService = new UploadService(storage);
    projects = [];
    versions = [];
    apiKey = generateApiKey();
    user = { ...testUser };
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  function createApp() {
    const app = new Hono();
    app.use('*', async (c, next) => {
      c.set('getApiKeyByHash' as any, async (hash: string) => {
        if (hash !== hashApiKey(apiKey)) return null;
        return { id: 'key-1', userId: user.id, revokedAt: null, user };
      });
      c.set('updateApiKeyLastUsed' as any, async () => {});
      c.set('quotaChecker' as any, unlimitedQuotaChecker);
      c.set('uploadService' as any, uploadService);

      c.set('getProjectBySlug' as any, async (slug: string) =>
        projects.find((p) => p.slug === slug) ?? null
      );
      c.set('createProject' as any, async (data: { ownerId: string; name: string; slug: string }) => {
        const p: StoredProject = {
          id: `proj-${projects.length + 1}`,
          ownerId: data.ownerId,
          name: data.name,
          slug: data.slug,
          description: null,
          liveVersionId: null,
          visibility: 'public',
          allowedEmails: [],
          settings: {},
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        projects.push(p);
        return p;
      });
      c.set('isSlugAvailable' as any, async (slug: string) =>
        !projects.some((p) => p.slug === slug)
      );
      c.set('countUserProjects' as any, async (ownerId: string) =>
        projects.filter((p) => p.ownerId === ownerId).length
      );
      c.set('countProjectVersions' as any, async (projectId: string) =>
        versions.filter((v) => v.projectId === projectId).length
      );
      c.set('getUserTotalStorageBytes' as any, async () =>
        versions.flatMap((v) => v.files).reduce((s, f) => s + f.sizeBytes, 0)
      );
      c.set('getLatestVersionNumber' as any, async (projectId: string) => {
        const nums = versions.filter((v) => v.projectId === projectId).map((v) => v.number);
        return nums.length ? Math.max(...nums) : 0;
      });
      c.set('createVersion' as any, async (data: any) => {
        const v: StoredVersion = {
          id: `ver-${versions.length + 1}`,
          projectId: data.projectId,
          number: data.number,
          title: data.title ?? null,
          source: data.source,
          parentId: null,
          createdById: data.createdById,
          createdAt: new Date(),
          files: data.files,
        };
        versions.push(v);
        return v;
      });
      c.set('setLiveVersion' as any, async (projectId: string, versionId: string) => {
        const p = projects.find((p) => p.id === projectId);
        if (p) p.liveVersionId = versionId;
      });
      c.set('listProjects' as any, async (ownerId: string) =>
        projects.filter((p) => p.ownerId === ownerId)
      );
      c.set('deleteProject' as any, async (id: string) => {
        const idx = projects.findIndex((p) => p.id === id);
        if (idx >= 0) projects.splice(idx, 1);
      });

      await next();
    });
    app.route('/api/v1', v1);
    return app;
  }

  const authHeader = () => ({ Authorization: `Bearer ${apiKey}` });

  it('POST /projects with html creates a project and returns url', async () => {
    const app = createApp();
    const form = new FormData();
    form.append('name', 'Hello World');
    form.append('html', '<h1>hi</h1>');

    const res = await app.request('/api/v1/projects', {
      method: 'POST',
      headers: authHeader(),
      body: form,
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.slug).toBe('hello-world');
    expect(body.versionNumber).toBe(1);
    expect(body.url).toMatch(/\/project\/hello-world$/);
    expect(body.created).toBe(true);
    expect(projects).toHaveLength(1);
    expect(versions).toHaveLength(1);
    expect(projects[0].liveVersionId).toBe('ver-1');
  });

  it('POST /projects with zip creates a project', async () => {
    const app = createApp();
    const zip = await createZip({ 'index.html': '<html><body>z</body></html>', 'a.css': 'x{}' });
    const form = new FormData();
    form.append('name', 'Zippy');
    form.append('file', new Blob([zip], { type: 'application/zip' }), 'project.zip');

    const res = await app.request('/api/v1/projects', {
      method: 'POST',
      headers: authHeader(),
      body: form,
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.slug).toBe('zippy');
    expect(body.entryPoint).toBe('index.html');
  });

  it('POST /projects second push with same slug pushes v2', async () => {
    const app = createApp();
    // First push
    const form1 = new FormData();
    form1.append('name', 'Demo');
    form1.append('html', '<h1>v1</h1>');
    await app.request('/api/v1/projects', { method: 'POST', headers: authHeader(), body: form1 });

    // Second push with same slug
    const form2 = new FormData();
    form2.append('slug', 'demo');
    form2.append('html', '<h1>v2</h1>');
    const res = await app.request('/api/v1/projects', { method: 'POST', headers: authHeader(), body: form2 });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.slug).toBe('demo');
    expect(body.versionNumber).toBe(2);
    expect(body.created).toBe(false);
    expect(projects).toHaveLength(1);
    expect(versions).toHaveLength(2);
    expect(projects[0].liveVersionId).toBe('ver-2');
  });

  it('POST /projects with slug owned by someone else returns 409', async () => {
    const app = createApp();
    projects.push({
      id: 'proj-x',
      ownerId: 'other-user',
      name: 'Taken',
      slug: 'taken',
      description: null,
      liveVersionId: null,
      visibility: 'public',
      allowedEmails: [],
      settings: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const form = new FormData();
    form.append('slug', 'taken');
    form.append('html', '<h1>nope</h1>');

    const res = await app.request('/api/v1/projects', {
      method: 'POST',
      headers: authHeader(),
      body: form,
    });

    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.code).toBe('SLUG_CONFLICT');
  });

  it('POST /projects returns 400 when neither file nor html provided', async () => {
    const app = createApp();
    const form = new FormData();
    form.append('name', 'Empty');

    const res = await app.request('/api/v1/projects', {
      method: 'POST',
      headers: authHeader(),
      body: form,
    });
    expect(res.status).toBe(400);
  });

  it('POST /projects rejects missing Bearer', async () => {
    const app = createApp();
    const form = new FormData();
    form.append('html', '<h1>x</h1>');
    const res = await app.request('/api/v1/projects', { method: 'POST', body: form });
    expect(res.status).toBe(401);
  });

  // Plan-based quota enforcement on the v1 API is covered by
  // packages/cloud/tests/routes/projects-limits.test.ts (plan behavior lives in cloud).

  it('POST /projects/:slug/versions pushes v2 to existing project', async () => {
    const app = createApp();
    // Create via one-shot first
    const form1 = new FormData();
    form1.append('name', 'Again');
    form1.append('html', '<h1>v1</h1>');
    await app.request('/api/v1/projects', { method: 'POST', headers: authHeader(), body: form1 });

    const form2 = new FormData();
    form2.append('html', '<h1>v2</h1>');
    form2.append('title', 'Second');
    const res = await app.request('/api/v1/projects/again/versions', {
      method: 'POST',
      headers: authHeader(),
      body: form2,
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.versionNumber).toBe(2);
    expect(versions[versions.length - 1].title).toBe('Second');
  });

  it('POST /projects/:slug/versions returns 404 when project missing', async () => {
    const app = createApp();
    const form = new FormData();
    form.append('html', '<h1>x</h1>');
    const res = await app.request('/api/v1/projects/nope/versions', {
      method: 'POST',
      headers: authHeader(),
      body: form,
    });
    expect(res.status).toBe(404);
  });

  it('GET /projects lists caller projects with url', async () => {
    const app = createApp();
    const form = new FormData();
    form.append('name', 'Mine');
    form.append('html', '<h1>x</h1>');
    await app.request('/api/v1/projects', { method: 'POST', headers: authHeader(), body: form });

    const res = await app.request('/api/v1/projects', { headers: authHeader() });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.projects).toHaveLength(1);
    expect(body.projects[0].url).toMatch(/\/project\/mine$/);
  });

  it('DELETE /projects/:slug removes the project', async () => {
    const app = createApp();
    const form = new FormData();
    form.append('name', 'Dead');
    form.append('html', '<h1>x</h1>');
    await app.request('/api/v1/projects', { method: 'POST', headers: authHeader(), body: form });

    const res = await app.request('/api/v1/projects/dead', {
      method: 'DELETE',
      headers: authHeader(),
    });
    expect(res.status).toBe(200);
    expect(projects).toHaveLength(0);
  });

  it('GET /whoami returns the caller', async () => {
    const app = createApp();
    const res = await app.request('/api/v1/whoami', { headers: authHeader() });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.email).toBe('api@example.com');
    expect(body.plan).toBe('free');
  });
});
