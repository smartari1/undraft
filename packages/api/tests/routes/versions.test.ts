import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Hono } from 'hono';
import { rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import JSZip from 'jszip';
import { versions, type Version } from '../../src/routes/versions.js';
import { UploadService, type ExtractedFile } from '../../src/services/upload.js';
import { LocalStorage } from '../../src/storage/local.js';
import { hashToken } from '../../src/services/auth.js';
import { SESSION_COOKIE } from '../../src/middleware/auth.js';

const testUser = {
  id: 'user-1',
  email: 'test@example.com',
  name: 'Test User',
  avatarUrl: null,
  plan: 'free',
};

const testProject = {
  id: 'proj-1',
  ownerId: 'user-1',
  liveVersionId: null as string | null,
};

const testToken = 'test-session-token-abc123def456ghi789jkl012mno345pq';
const testTokenHash = hashToken(testToken);

function createZip(files: Record<string, string>): Promise<Buffer> {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) {
    zip.file(path, content);
  }
  return zip.generateAsync({ type: 'nodebuffer' });
}

function authHeaders() {
  return { Cookie: `${SESSION_COOKIE}=${testToken}` };
}

describe('Versions API', () => {
  let testDir: string;
  let storage: LocalStorage;
  let uploadService: UploadService;
  let versionStore: (Version & { files: ExtractedFile[] })[];

  beforeEach(() => {
    testDir = join(tmpdir(), `undraft-ver-test-${Date.now()}`);
    storage = new LocalStorage(testDir);
    uploadService = new UploadService(storage);
    versionStore = [];
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  function createApp() {
    const app = new Hono();

    app.use('*', async (c, next) => {
      c.set('getSession' as any, async (hash: string) =>
        hash === testTokenHash ? testUser : null
      );
      c.set('getProjectBySlug' as any, async (slug: string) =>
        slug === 'test-project' ? { ...testProject } : null
      );
      c.set('uploadService' as any, uploadService);
      c.set('getLatestVersionNumber' as any, async () => versionStore.length);
      c.set('createVersion' as any, async (data: any) => {
        const version: Version & { files: ExtractedFile[] } = {
          id: `ver-${versionStore.length + 1}`,
          projectId: data.projectId,
          number: data.number,
          title: data.title,
          description: null,
          source: data.source,
          parentId: null,
          createdById: data.createdById,
          createdAt: new Date(),
          files: data.files,
        };
        versionStore.push(version);
        return version;
      });
      c.set('listVersions' as any, async (projectId: string) =>
        versionStore.filter((v) => v.projectId === projectId)
      );
      c.set('getVersion' as any, async (projectId: string, number: number) =>
        versionStore.find((v) => v.projectId === projectId && v.number === number) || null
      );
      c.set('getVersionManifest' as any, async (projectId: string, number: number) => {
        const version = versionStore.find((v) => v.projectId === projectId && v.number === number);
        return version?.files.map((f) => ({ path: f.path, contentHash: f.contentHash })) || [];
      });
      c.set('setLiveVersion' as any, async (projectId: string, versionId: string) => {
        testProject.liveVersionId = versionId;
      });
      await next();
    });

    app.route('/projects/:slug/versions', versions);
    return app;
  }

  it('POST uploads a ZIP and creates version', async () => {
    const app = createApp();
    const zipBuffer = await createZip({
      'index.html': '<html><body>v1</body></html>',
      'style.css': 'body {}',
    });

    const formData = new FormData();
    formData.append('file', new Blob([zipBuffer], { type: 'application/zip' }), 'project.zip');
    formData.append('title', 'Initial version');

    const res = await app.request('/projects/test-project/versions', {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.version.number).toBe(1);
    expect(body.version.title).toBe('Initial version');
    expect(body.entryPoint).toBe('index.html');
  });

  it('POST returns 400 without file', async () => {
    const app = createApp();
    const formData = new FormData();

    const res = await app.request('/projects/test-project/versions', {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    });

    expect(res.status).toBe(400);
  });

  it('GET lists versions', async () => {
    const app = createApp();

    // Upload a version first
    const zipBuffer = await createZip({ 'index.html': '<html></html>' });
    const formData = new FormData();
    formData.append('file', new Blob([zipBuffer]), 'p.zip');
    await app.request('/projects/test-project/versions', {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    });

    const res = await app.request('/projects/test-project/versions', {
      headers: authHeaders(),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.versions).toHaveLength(1);
  });

  it('GET /:number returns version details', async () => {
    const app = createApp();
    const zipBuffer = await createZip({ 'index.html': '<html></html>' });
    const formData = new FormData();
    formData.append('file', new Blob([zipBuffer]), 'p.zip');
    await app.request('/projects/test-project/versions', {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    });

    const res = await app.request('/projects/test-project/versions/1', {
      headers: authHeaders(),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.version.number).toBe(1);
  });

  it('returns 404 for missing project', async () => {
    const app = createApp();
    const res = await app.request('/projects/nonexistent/versions', {
      headers: authHeaders(),
    });
    expect(res.status).toBe(404);
  });

  it('accepts single file upload (non-ZIP HTML)', async () => {
    const app = createApp();

    const formData = new FormData();
    const content = '<html><body><h1>Hello Single</h1></body></html>';
    const file = new File([content], 'page.html', { type: 'text/html' });
    formData.append('file', file);

    const res = await app.request('/projects/test-project/versions', {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.version).toBeDefined();
    expect(data.entryPoint).toBe('index.html');
  });

  it('accepts single image file upload', async () => {
    const app = createApp();

    const formData = new FormData();
    const file = new File(['fake-png'], 'screenshot.png', { type: 'image/png' });
    formData.append('file', file);

    const res = await app.request('/projects/test-project/versions', {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    });

    expect(res.status).toBe(201);
  });

  it('accepts single code file upload', async () => {
    const app = createApp();

    const formData = new FormData();
    const file = new File(['console.log("hello")'], 'app.js', { type: 'application/javascript' });
    formData.append('file', file);

    const res = await app.request('/projects/test-project/versions', {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    });

    expect(res.status).toBe(201);
  });

  it('POST rollback sets live version', async () => {
    const app = createApp();
    const zipBuffer = await createZip({ 'index.html': '<html></html>' });

    // Upload v1
    const formData1 = new FormData();
    formData1.append('file', new Blob([zipBuffer]), 'p.zip');
    await app.request('/projects/test-project/versions', {
      method: 'POST',
      headers: authHeaders(),
      body: formData1,
    });

    // Upload v2
    const formData2 = new FormData();
    formData2.append('file', new Blob([zipBuffer]), 'p.zip');
    await app.request('/projects/test-project/versions', {
      method: 'POST',
      headers: authHeaders(),
      body: formData2,
    });

    // Rollback to v1
    const res = await app.request('/projects/test-project/versions/1/rollback', {
      method: 'POST',
      headers: authHeaders(),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
  });
});
