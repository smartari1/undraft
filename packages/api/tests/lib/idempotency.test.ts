import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Hono } from 'hono';
import { rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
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

type IdempRow = {
  apiKeyId: string;
  key: string;
  method: string;
  path: string;
  status: number;
  responseBody: unknown;
  expiresAt: Date;
};

describe('idempotency on POST /api/v1/projects', () => {
  let testDir: string;
  let apiKey: string;
  let projects: StoredProject[];
  let versions: Array<{ projectId: string; number: number; files: ExtractedFile[]; id: string; title: string | null }>;
  let idempRecords: IdempRow[];

  beforeEach(() => {
    testDir = join(tmpdir(), `idemp-${Date.now()}-${Math.random()}`);
    apiKey = generateApiKey();
    projects = [];
    versions = [];
    idempRecords = [];
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  function createApp() {
    const storage = new LocalStorage(testDir);
    const uploadService = new UploadService(storage);
    const app = new Hono();

    app.use('*', async (c, next) => {
      c.set('getApiKeyByHash' as any, async (hash: string) => {
        if (hash !== hashApiKey(apiKey)) return null;
        return { id: 'key-1', userId: testUser.id, revokedAt: null, user: testUser };
      });
      c.set('updateApiKeyLastUsed' as any, async () => {});
      c.set('quotaChecker' as any, unlimitedQuotaChecker);
      c.set('uploadService' as any, uploadService);

      c.set('getProjectBySlug' as any, async (slug: string) =>
        projects.find((p) => p.slug === slug) ?? null
      );
      c.set('createProject' as any, async (data: any) => {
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
      c.set('countUserProjects' as any, async () => projects.length);
      c.set('countProjectVersions' as any, async (pid: string) =>
        versions.filter((v) => v.projectId === pid).length
      );
      c.set('getUserTotalStorageBytes' as any, async () => 0);
      c.set('getLatestVersionNumber' as any, async (pid: string) => {
        const nums = versions.filter((v) => v.projectId === pid).map((v) => v.number);
        return nums.length ? Math.max(...nums) : 0;
      });
      c.set('createVersion' as any, async (data: any) => {
        const v = {
          id: `ver-${versions.length + 1}`,
          projectId: data.projectId,
          number: data.number,
          title: data.title ?? null,
          files: data.files,
        };
        versions.push(v);
        return v;
      });
      c.set('setLiveVersion' as any, async () => {});
      c.set('listProjects' as any, async () => []);
      c.set('deleteProject' as any, async () => {});

      // Idempotency DI
      c.set('getIdempotencyRecord' as any, async (apiKeyId: string, key: string) =>
        idempRecords.find(
          (r) => r.apiKeyId === apiKeyId && r.key === key && r.expiresAt.getTime() > Date.now()
        ) ?? null
      );
      c.set('saveIdempotencyRecord' as any, async (data: IdempRow) => {
        const exists = idempRecords.find(
          (r) => r.apiKeyId === data.apiKeyId && r.key === data.key
        );
        if (!exists) idempRecords.push(data);
      });

      await next();
    });

    app.route('/api/v1', v1);
    return app;
  }

  const authHeader = () => ({ Authorization: `Bearer ${apiKey}` });

  it('same Idempotency-Key replays the first response; only one project is created', async () => {
    const app = createApp();
    const form1 = new FormData();
    form1.append('name', 'First');
    form1.append('html', '<h1>a</h1>');

    const res1 = await app.request('/api/v1/projects', {
      method: 'POST',
      headers: { ...authHeader(), 'Idempotency-Key': 'abc-123' },
      body: form1,
    });
    const body1 = await res1.json();
    expect(res1.status).toBe(201);
    expect(projects).toHaveLength(1);

    // Second call with same key but DIFFERENT body — we still replay first.
    const form2 = new FormData();
    form2.append('name', 'Different');
    form2.append('html', '<h1>b</h1>');
    const res2 = await app.request('/api/v1/projects', {
      method: 'POST',
      headers: { ...authHeader(), 'Idempotency-Key': 'abc-123' },
      body: form2,
    });
    const body2 = await res2.json();
    expect(res2.status).toBe(201);
    expect(body2).toEqual(body1);
    // No second project created
    expect(projects).toHaveLength(1);
  });

  it('different Idempotency-Key creates a second project', async () => {
    const app = createApp();
    const form1 = new FormData();
    form1.append('name', 'One');
    form1.append('html', '<h1>a</h1>');
    await app.request('/api/v1/projects', {
      method: 'POST',
      headers: { ...authHeader(), 'Idempotency-Key': 'first' },
      body: form1,
    });

    const form2 = new FormData();
    form2.append('name', 'Two');
    form2.append('html', '<h1>b</h1>');
    await app.request('/api/v1/projects', {
      method: 'POST',
      headers: { ...authHeader(), 'Idempotency-Key': 'second' },
      body: form2,
    });

    expect(projects).toHaveLength(2);
  });

  it('no Idempotency-Key = normal behavior, two calls = two projects', async () => {
    const app = createApp();
    for (let i = 0; i < 2; i++) {
      const form = new FormData();
      form.append('name', `p${i}`);
      form.append('html', '<h1>x</h1>');
      await app.request('/api/v1/projects', {
        method: 'POST',
        headers: authHeader(),
        body: form,
      });
    }
    expect(projects).toHaveLength(2);
  });

  // Plan-limit error replay is covered by packages/cloud/tests/routes/projects-limits.test.ts
  // (cloud is where plan-based quotas live).
});
