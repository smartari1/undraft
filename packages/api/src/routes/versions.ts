import { Hono } from 'hono';
import { requireAuth, optionalAuth, type AuthUser } from '../middleware/auth.js';
import type { UploadService, ExtractedFile } from '../services/upload.js';
import { computeManifestDiff, type VersionManifest } from '../services/diff.js';
import type { QuotaChecker } from '../quotas/checker.js';
import { isUserAllowed, canUpload, canDownload, toAccessRole } from '../lib/permissions.js';
import type { StorageAdapter } from '../storage/interface.js';

export type Version = {
  id: string;
  projectId: string;
  number: number;
  title: string | null;
  description: string | null;
  source: 'upload' | 'ai_edit' | 'rollback';
  parentId: string | null;
  createdById: string;
  createdAt: Date;
  files?: ExtractedFile[];
};

type ProjectRow = {
  id: string;
  ownerId: string;
  liveVersionId: string | null;
  visibility: string;
  allowedEmails: string[];
  settings: Record<string, any>;
};

type VersionsEnv = {
  Variables: {
    user: AuthUser;
    getSession: (hash: string) => Promise<AuthUser | null>;
    getProjectBySlug: (slug: string) => Promise<ProjectRow | null>;
    getOwnerById: (id: string) => Promise<{ plan: string } | null>;
    createVersion: (data: {
      projectId: string;
      number: number;
      title?: string;
      source: 'upload' | 'ai_edit' | 'rollback';
      parentId?: string;
      createdById: string;
      files: ExtractedFile[];
      entryPoint: string;
    }) => Promise<Version>;
    listVersions: (projectId: string) => Promise<Version[]>;
    getVersion: (projectId: string, number: number) => Promise<(Version & { files: ExtractedFile[] }) | null>;
    getVersionManifest: (projectId: string, number: number) => Promise<VersionManifest[]>;
    setLiveVersion: (projectId: string, versionId: string) => Promise<void>;
    getLatestVersionNumber: (projectId: string) => Promise<number>;
    uploadService: UploadService;
    storage: StorageAdapter;
    quotaChecker: QuotaChecker;
  };
};

function getAccessRole(project: ProjectRow) {
  const settings = project.settings || {};
  return project.visibility === 'restricted'
    ? toAccessRole(settings.restrictedRole)
    : toAccessRole(settings.publicRole);
}

function buildPermOpts(project: ProjectRow, user: AuthUser | null) {
  const isOwner = !!(user && project.ownerId === user.id);
  const isAllowed = !!(user && isUserAllowed(project.allowedEmails || [], user.email));
  return {
    isOwner,
    visibility: project.visibility || 'public',
    isAllowed,
    isAuthenticated: !!user,
    accessRole: getAccessRole(project),
  };
}

const versions = new Hono<VersionsEnv>();

// Upload new version
versions.post('/', requireAuth, async (c) => {
  const slug = c.req.param('slug')!;
  const user = c.get('user');
  const getProjectBySlug = c.get('getProjectBySlug');

  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);

  const perms = buildPermOpts(project, user);
  if (!canUpload(perms)) return c.json({ error: 'Forbidden' }, 403);

  // Plan limits use the project OWNER's plan (not the uploader)
  const ownerPlan = perms.isOwner ? user.plan : await getOwnerPlan(c, project.ownerId);

  const countProjectVersions = c.get('countProjectVersions' as any) as ((projectId: string) => Promise<number>) | undefined;
  const quotaChecker = c.get('quotaChecker');
  if (countProjectVersions && quotaChecker) {
    const versionCount = await countProjectVersions(project.id);
    const check = await quotaChecker.canAddVersion({
      projectId: project.id,
      ownerId: project.ownerId,
      ownerPlan,
      currentVersionCount: versionCount,
    });
    if (!check.ok) {
      const { ok: _ok, status, message, ...rest } = check;
      return c.json({ error: message, ...rest }, status as any);
    }
  }

  const formData = await c.req.formData();
  const file = formData.get('file') as File | null;
  const title = formData.get('title') as string | null;

  if (!file) return c.json({ error: 'File is required' }, 400);

  const buffer = Buffer.from(await file.arrayBuffer());
  const uploadService = c.get('uploadService');

  try {
    const isZip = (buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4B && buffer[2] === 0x03 && buffer[3] === 0x04)
      || file.name.toLowerCase().endsWith('.zip');

    const result = isZip
      ? await uploadService.processZip(buffer)
      : await uploadService.processSingleFile(file.name, buffer);

    // Storage limit check using owner's plan
    const getUserTotalStorageBytes = c.get('getUserTotalStorageBytes' as any) as ((userId: string) => Promise<number>) | undefined;
    if (getUserTotalStorageBytes && quotaChecker) {
      const currentStorage = await getUserTotalStorageBytes(project.ownerId);
      const uploadSize = result.files.reduce((sum: number, f: any) => sum + f.sizeBytes, 0);
      const check = await quotaChecker.canUploadBytes({
        userId: project.ownerId,
        ownerPlan,
        currentBytes: currentStorage,
        uploadBytes: uploadSize,
      });
      if (!check.ok) {
        const { ok: _ok, status, message, ...rest } = check;
        return c.json({ error: message, ...rest }, status as any);
      }
    }

    const getLatestVersionNumber = c.get('getLatestVersionNumber');
    const latestNumber = await getLatestVersionNumber(project.id);
    const newNumber = latestNumber + 1;

    const createVersion = c.get('createVersion');
    const version = await createVersion({
      projectId: project.id,
      number: newNumber,
      title: title || `Version ${newNumber}`,
      source: 'upload',
      createdById: user.id,
      files: result.files,
      entryPoint: result.entryPoint,
    });

    const setLiveVersion = c.get('setLiveVersion');
    await setLiveVersion(project.id, version.id);

    return c.json({ version, entryPoint: result.entryPoint }, 201);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
});

// List versions (owners/editors see full data, others see metadata only)
versions.get('/', optionalAuth, async (c) => {
  const slug = c.req.param('slug')!;
  const user = c.get('user');
  const getProjectBySlug = c.get('getProjectBySlug');

  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);

  const listVersions = c.get('listVersions');
  const versionList = await listVersions(project.id);

  const perms = buildPermOpts(project, user);
  if (perms.isOwner || canDownload(perms)) {
    return c.json({ versions: versionList });
  }

  // Visitors get metadata only (no files)
  const publicVersions = versionList.map((v: Version) => ({
    id: v.id,
    number: v.number,
    title: v.title,
    source: v.source,
    createdAt: v.createdAt,
  }));

  return c.json({ versions: publicVersions });
});

// Get version details
versions.get('/:number', requireAuth, async (c) => {
  const slug = c.req.param('slug')!;
  const number = parseInt(c.req.param('number')!);
  const user = c.get('user');
  const getProjectBySlug = c.get('getProjectBySlug');

  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);

  const perms = buildPermOpts(project, user);
  if (!canDownload(perms)) return c.json({ error: 'Forbidden' }, 403);

  const getVersion = c.get('getVersion');
  const version = await getVersion(project.id, number);

  if (!version) return c.json({ error: 'Version not found' }, 404);

  return c.json({ version });
});

// Download version as ZIP
versions.get('/:number/download', requireAuth, async (c) => {
  const slug = c.req.param('slug')!;
  const number = parseInt(c.req.param('number')!);
  const user = c.get('user');
  const getProjectBySlug = c.get('getProjectBySlug');

  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);

  const perms = buildPermOpts(project, user);
  if (!canDownload(perms)) return c.json({ error: 'Forbidden' }, 403);

  const getVersion = c.get('getVersion');
  const version = await getVersion(project.id, number);
  if (!version) return c.json({ error: 'Version not found' }, 404);

  const storage: StorageAdapter = c.get('storage');
  const { default: archiver } = await import('archiver');
  const { PassThrough } = await import('stream');

  const passthrough = new PassThrough();
  const archive = archiver('zip', { zlib: { level: 5 } });
  archive.pipe(passthrough);

  for (const file of version.files || []) {
    const blob = await storage.get(file.contentHash);
    if (blob) {
      archive.append(blob.data, { name: file.path });
    }
  }

  await archive.finalize();

  // Collect into buffer (Hono needs a complete response body)
  const chunks: Buffer[] = [];
  for await (const chunk of passthrough) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const zipBuffer = Buffer.concat(chunks);

  const filename = `${slug}-v${number}.zip`;
  return new Response(zipBuffer, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': String(zipBuffer.length),
    },
  });
});

// Diff between two versions
versions.get('/:n1/diff/:n2', requireAuth, async (c) => {
  const slug = c.req.param('slug')!;
  const n1 = parseInt(c.req.param('n1')!);
  const n2 = parseInt(c.req.param('n2')!);
  const user = c.get('user');
  const getProjectBySlug = c.get('getProjectBySlug');

  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);

  const perms = buildPermOpts(project, user);
  if (!canDownload(perms)) return c.json({ error: 'Forbidden' }, 403);

  const getVersionManifest = c.get('getVersionManifest');
  const [oldManifest, newManifest] = await Promise.all([
    getVersionManifest(project.id, n1),
    getVersionManifest(project.id, n2),
  ]);

  const diffs = computeManifestDiff(oldManifest, newManifest);

  return c.json({ diffs, from: n1, to: n2 });
});

// Rollback to a version (owner-only)
versions.post('/:number/rollback', requireAuth, async (c) => {
  const slug = c.req.param('slug')!;
  const number = parseInt(c.req.param('number')!);
  const user = c.get('user');
  const getProjectBySlug = c.get('getProjectBySlug');

  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);
  if (project.ownerId !== user.id) return c.json({ error: 'Forbidden' }, 403);

  const getVersion = c.get('getVersion');
  const version = await getVersion(project.id, number);
  if (!version) return c.json({ error: 'Version not found' }, 404);

  const setLiveVersion = c.get('setLiveVersion');
  await setLiveVersion(project.id, version.id);

  return c.json({ ok: true, liveVersionId: version.id });
});

async function getOwnerPlan(c: any, ownerId: string): Promise<string> {
  const getOwnerById = c.get('getOwnerById' as any) as ((id: string) => Promise<{ plan: string } | null>) | undefined;
  if (getOwnerById) {
    const owner = await getOwnerById(ownerId);
    return owner?.plan || 'free';
  }
  return 'free';
}

export { versions };
