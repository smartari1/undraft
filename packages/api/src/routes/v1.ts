import { Hono } from 'hono';
import { requireApiKey } from '../middleware/api-key.js';
import type { AuthUser } from '../middleware/auth.js';
import { pushProject, isPushError, type PushContent, type PushDeps } from '../lib/push-project.js';
import { generateSlug } from '../lib/slug.js';
import { lookupIdempotent, saveIdempotent } from '../lib/idempotency.js';
import type { QuotaChecker } from '../quotas/checker.js';
import type { Project } from './projects.js';

type V1Env = {
  Variables: {
    user: AuthUser;
    apiKeyId: string;
    // From DI — identical to existing routes
    uploadService: PushDeps['uploadService'];
    getProjectBySlug: (slug: string) => Promise<any>;
    createProject: PushDeps['createProject'];
    isSlugAvailable: PushDeps['isSlugAvailable'];
    countUserProjects?: PushDeps['countUserProjects'];
    countProjectVersions?: PushDeps['countProjectVersions'];
    getUserTotalStorageBytes?: PushDeps['getUserTotalStorageBytes'];
    getLatestVersionNumber: PushDeps['getLatestVersionNumber'];
    createVersion: PushDeps['createVersion'];
    setLiveVersion: PushDeps['setLiveVersion'];
    listProjects: (ownerId: string) => Promise<Project[]>;
    deleteProject: (id: string) => Promise<void>;
    getOwnerById?: (id: string) => Promise<{ plan: string } | null>;
    quotaChecker: QuotaChecker;
  };
};

const v1 = new Hono<V1Env>();

v1.use('*', requireApiKey);

function publicBaseUrl(): string {
  return process.env.PUBLIC_BASE_URL || 'https://undraft.page';
}

function projectUrl(slug: string): string {
  return `${publicBaseUrl()}/project/${slug}`;
}

function gatherDeps(c: any): PushDeps {
  return {
    uploadService: c.get('uploadService'),
    getProjectBySlug: c.get('getProjectBySlug'),
    createProject: c.get('createProject'),
    isSlugAvailable: c.get('isSlugAvailable'),
    countUserProjects: c.get('countUserProjects'),
    countProjectVersions: c.get('countProjectVersions'),
    getUserTotalStorageBytes: c.get('getUserTotalStorageBytes'),
    getLatestVersionNumber: c.get('getLatestVersionNumber'),
    createVersion: c.get('createVersion'),
    setLiveVersion: c.get('setLiveVersion'),
    quotaChecker: c.get('quotaChecker'),
  };
}

async function resolveContent(c: any): Promise<
  | { ok: true; content: PushContent; form: FormData }
  | { ok: false; status: number; error: string }
> {
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return { ok: false, status: 400, error: 'Expected multipart/form-data body' };
  }

  const file = form.get('file');
  const html = form.get('html');

  if (html != null) {
    if (typeof html !== 'string') {
      return { ok: false, status: 400, error: '`html` must be a string' };
    }
    return {
      ok: true,
      form,
      content: { kind: 'single', filename: 'index.html', buffer: Buffer.from(html, 'utf-8') },
    };
  }

  if (file && typeof file !== 'string') {
    const buffer = Buffer.from(await (file as File).arrayBuffer());
    const filename = (file as File).name || 'upload';
    const isZip = filename.toLowerCase().endsWith('.zip')
      || (buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4B && buffer[2] === 0x03 && buffer[3] === 0x04);
    return {
      ok: true,
      form,
      content: isZip ? { kind: 'zip', buffer } : { kind: 'single', filename, buffer },
    };
  }

  return { ok: false, status: 400, error: 'Provide a `file` or `html` field' };
}

// ── POST /api/v1/projects ── one-shot create-or-update + upload
v1.post('/projects', async (c) => {
  const user = c.get('user');

  // Idempotency: if this exact (api_key, key) has been seen, replay the cached response.
  const cached = await lookupIdempotent(c);
  if (cached) {
    return c.json(cached.responseBody as any, cached.status as any);
  }

  const resolved = await resolveContent(c);
  if (!resolved.ok) return c.json({ error: resolved.error }, resolved.status as any);

  const { form, content } = resolved;
  const name = (form.get('name') as string | null)?.trim() || undefined;
  const slugInput = (form.get('slug') as string | null)?.trim() || undefined;
  const title = (form.get('title') as string | null)?.trim() || undefined;

  const requestedSlug = slugInput ? generateSlug(slugInput) : undefined;

  const result = await pushProject(
    { id: user.id, plan: user.plan },
    { name, requestedSlug, title, content },
    gatherDeps(c)
  );

  if (isPushError(result)) {
    const { status, message, ok: _ok, ...rest } = result as any;
    const body = { error: message, ...rest };
    await saveIdempotent(c, { status, body });
    return c.json(body, status as any);
  }

  const body = {
    url: projectUrl(result.project.slug),
    slug: result.project.slug,
    projectId: result.project.id,
    versionId: result.version.id,
    versionNumber: result.version.number,
    entryPoint: result.entryPoint,
    created: result.created,
  };
  await saveIdempotent(c, { status: 201, body });
  return c.json(body, 201);
});

// ── POST /api/v1/projects/:slug/versions ── push new version to existing project
v1.post('/projects/:slug/versions', async (c) => {
  const user = c.get('user');
  const slug = c.req.param('slug');

  const cached = await lookupIdempotent(c);
  if (cached) return c.json(cached.responseBody as any, cached.status as any);

  const getProjectBySlug = c.get('getProjectBySlug');
  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);
  if (project.ownerId !== user.id) return c.json({ error: 'Forbidden' }, 403);

  const resolved = await resolveContent(c);
  if (!resolved.ok) return c.json({ error: resolved.error }, resolved.status as any);

  const title = (resolved.form.get('title') as string | null)?.trim() || undefined;

  const result = await pushProject(
    { id: user.id, plan: user.plan },
    { requestedSlug: slug, title, content: resolved.content },
    gatherDeps(c)
  );

  if (isPushError(result)) {
    const { status, message, ok: _ok, ...rest } = result as any;
    const body = { error: message, ...rest };
    await saveIdempotent(c, { status, body });
    return c.json(body, status as any);
  }

  const versionsBody = {
    url: projectUrl(result.project.slug),
    slug: result.project.slug,
    projectId: result.project.id,
    versionId: result.version.id,
    versionNumber: result.version.number,
    entryPoint: result.entryPoint,
  };
  await saveIdempotent(c, { status: 201, body: versionsBody });
  return c.json(versionsBody, 201);
});

// ── GET /api/v1/projects ── list caller's projects
v1.get('/projects', async (c) => {
  const user = c.get('user');
  const listProjects = c.get('listProjects');
  const projects = await listProjects(user.id);
  return c.json({
    projects: projects.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      description: p.description,
      url: projectUrl(p.slug),
      liveVersionId: p.liveVersionId,
      visibility: p.visibility,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    })),
  });
});

// ── GET /api/v1/projects/:slug ── metadata for one project
v1.get('/projects/:slug', async (c) => {
  const user = c.get('user');
  const slug = c.req.param('slug');
  const getProjectBySlug = c.get('getProjectBySlug');
  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);
  if (project.ownerId !== user.id) return c.json({ error: 'Forbidden' }, 403);

  return c.json({
    project: {
      id: project.id,
      slug: project.slug,
      name: project.name,
      description: project.description,
      url: projectUrl(project.slug),
      liveVersionId: project.liveVersionId,
      visibility: project.visibility,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    },
  });
});

// ── DELETE /api/v1/projects/:slug ── owner-only delete
v1.delete('/projects/:slug', async (c) => {
  const user = c.get('user');
  const slug = c.req.param('slug');
  const getProjectBySlug = c.get('getProjectBySlug');
  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);
  if (project.ownerId !== user.id) return c.json({ error: 'Forbidden' }, 403);

  const deleteProject = c.get('deleteProject');
  await deleteProject(project.id);
  return c.json({ ok: true });
});

// ── GET /api/v1/whoami ── echo authenticated user
v1.get('/whoami', async (c) => {
  const user = c.get('user');
  return c.json({ id: user.id, email: user.email, name: user.name, plan: user.plan });
});

export { v1 };
