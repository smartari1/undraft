import { Hono } from 'hono';
import { requireAuth, type AuthUser } from '../middleware/auth.js';
import { isUserAllowed, canUpload, toAccessRole } from '../lib/permissions.js';
import type { QuotaChecker } from '../quotas/checker.js';
import { applyTextEdit } from '../services/text-edit.js';
import { sha256 } from '../lib/hash.js';
import { findEntryPoint } from '../lib/validate.js';
import type { StorageAdapter } from '../storage/interface.js';

type ProjectRow = {
  id: string;
  ownerId: string;
  liveVersionId: string | null;
  visibility: string;
  allowedEmails: string[];
  settings: Record<string, any>;
};

type VersionFile = {
  filePath: string;
  contentHash: string;
  sizeBytes: number;
  mimeType: string;
};

type TextEditsEnv = {
  Variables: {
    user: AuthUser;
    getProjectBySlug: (slug: string) => Promise<ProjectRow | null>;
    getOwnerById: (id: string) => Promise<{ plan: string } | null>;
    getVersionFiles: (versionId: string) => Promise<Array<{ filePath: string; contentHash: string; mimeType: string }>>;
    getVersionFilesWithSize: (versionId: string) => Promise<VersionFile[]>;
    countMonthlyAiEdits: (ownerId: string) => Promise<number>;
    createVersion: (data: {
      projectId: string;
      number: number;
      title?: string;
      source: 'upload' | 'ai_edit' | 'rollback';
      parentId?: string;
      createdById: string;
      files: Array<{ path: string; contentHash: string; sizeBytes: number; mimeType: string }>;
      entryPoint: string;
    }) => Promise<any>;
    setLiveVersion: (projectId: string, versionId: string) => Promise<void>;
    getLatestVersionNumber: (projectId: string) => Promise<number>;
    storage: StorageAdapter;
    quotaChecker: QuotaChecker;
  };
};

const textEdits = new Hono<TextEditsEnv>();

textEdits.post('/', requireAuth, async (c) => {
  const slug = c.req.param('slug')!;
  const user = c.get('user');
  const getProjectBySlug = c.get('getProjectBySlug');

  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);

  // Permission check: must have editor role or be owner
  const isOwner = project.ownerId === user.id;
  const isAllowed = isUserAllowed(project.allowedEmails || [], user.email);
  const settings = project.settings || {};
  const accessRole = project.visibility === 'restricted'
    ? toAccessRole(settings.restrictedRole)
    : toAccessRole(settings.publicRole);

  const perms = { isOwner, visibility: project.visibility || 'public', isAllowed, isAuthenticated: true, accessRole };
  if (!canUpload(perms)) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  // Quota check (delegated to injected checker: unlimited in OSS, plan-gated in cloud).
  const ownerPlan = isOwner ? user.plan : await getOwnerPlan(c, project.ownerId);
  const countMonthlyAiEdits = c.get('countMonthlyAiEdits');
  const monthlyEdits = await countMonthlyAiEdits(project.ownerId);
  const quotaChecker = c.get('quotaChecker');
  if (quotaChecker) {
    const check = await quotaChecker.canAiEdit({
      ownerId: project.ownerId,
      ownerPlan,
      monthlyEditCount: monthlyEdits,
    });
    if (!check.ok) {
      const { ok: _ok, status, message, ...rest } = check;
      return c.json({ error: message, ...rest }, status as any);
    }
  }

  // Parse request body
  const body = await c.req.json<{ fId: string; newText: string; versionId: string }>();

  if (!body.fId || typeof body.fId !== 'string') {
    return c.json({ error: 'fId is required' }, 400);
  }
  if (typeof body.newText !== 'string') {
    return c.json({ error: 'newText is required' }, 400);
  }
  if (!body.versionId || typeof body.versionId !== 'string') {
    return c.json({ error: 'versionId is required' }, 400);
  }

  // Get version files
  const getVersionFilesWithSize = c.get('getVersionFilesWithSize');
  const files = await getVersionFilesWithSize(body.versionId);
  if (!files || files.length === 0) {
    return c.json({ error: 'Version not found or has no files' }, 404);
  }

  // Find HTML entry point
  const filePaths = files.map((f) => f.filePath);
  const entryPoint = findEntryPoint(filePaths) || 'index.html';
  const htmlFile = files.find((f) => f.filePath === entryPoint);

  if (!htmlFile) {
    return c.json({ error: 'HTML entry point not found in version' }, 404);
  }

  // Fetch raw HTML from storage
  const storage: StorageAdapter = c.get('storage');
  const blob = await storage.get(htmlFile.contentHash);
  if (!blob) {
    return c.json({ error: 'HTML file not found in storage' }, 500);
  }

  const rawHtml = blob.data.toString('utf-8');

  // Apply the text edit
  let modifiedHtml: string;
  try {
    modifiedHtml = applyTextEdit(rawHtml, body.fId, body.newText);
  } catch (err: any) {
    return c.json({ error: err.message || 'Failed to apply text edit' }, 400);
  }

  // Store the modified HTML
  const modifiedBuffer = Buffer.from(modifiedHtml, 'utf-8');
  const newHash = sha256(modifiedBuffer);

  const exists = await storage.exists(newHash);
  if (!exists) {
    await storage.put(newHash, modifiedBuffer, 'text/html');
  }

  // Build new files array (replace the HTML file, keep everything else)
  const newFiles = files.map((f) => {
    if (f.filePath === entryPoint) {
      return {
        path: f.filePath,
        contentHash: newHash,
        sizeBytes: modifiedBuffer.length,
        mimeType: 'text/html',
      };
    }
    return {
      path: f.filePath,
      contentHash: f.contentHash,
      sizeBytes: f.sizeBytes,
      mimeType: f.mimeType,
    };
  });

  // Create new version
  const getLatestVersionNumber = c.get('getLatestVersionNumber');
  const latestNumber = await getLatestVersionNumber(project.id);
  const newNumber = latestNumber + 1;

  const createVersion = c.get('createVersion');
  const version = await createVersion({
    projectId: project.id,
    number: newNumber,
    title: `Text edit v${newNumber}`,
    source: 'ai_edit',
    parentId: body.versionId,
    createdById: user.id,
    files: newFiles,
    entryPoint,
  });

  // Set as live version
  const setLiveVersion = c.get('setLiveVersion');
  await setLiveVersion(project.id, version.id);

  return c.json({ version, success: true }, 201);
});

async function getOwnerPlan(c: any, ownerId: string): Promise<string> {
  const getOwnerById = c.get('getOwnerById' as any) as ((id: string) => Promise<{ plan: string } | null>) | undefined;
  if (getOwnerById) {
    const owner = await getOwnerById(ownerId);
    return owner?.plan || 'free';
  }
  return 'free';
}

export { textEdits };
