import type { UploadService, UploadResult, ExtractedFile } from '../services/upload.js';
import type { QuotaChecker, QuotaDenied } from '../quotas/checker.js';
import { unlimitedQuotaChecker } from '../quotas/checker.js';
import { generateSlug, appendRandomSuffix } from './slug.js';

type Visibility = string;

export type PushProjectRow = {
  id: string;
  ownerId: string;
  slug: string;
  liveVersionId: string | null;
  visibility: Visibility;
  allowedEmails: string[];
  settings: Record<string, unknown>;
};

export type PushVersionRow = {
  id: string;
  projectId: string;
  number: number;
  title: string | null;
  source: 'upload' | 'ai_edit' | 'rollback';
  createdById: string;
  createdAt: Date;
};

export type PushContent =
  | { kind: 'zip'; buffer: Buffer }
  | { kind: 'single'; filename: string; buffer: Buffer };

export type PushDeps = {
  uploadService: UploadService;
  getProjectBySlug: (slug: string) => Promise<PushProjectRow | null>;
  createProject: (data: { ownerId: string; name: string; slug: string }) => Promise<PushProjectRow>;
  isSlugAvailable: (slug: string) => Promise<boolean>;
  countUserProjects?: (ownerId: string) => Promise<number>;
  countProjectVersions?: (projectId: string) => Promise<number>;
  getUserTotalStorageBytes?: (userId: string) => Promise<number>;
  getLatestVersionNumber: (projectId: string) => Promise<number>;
  createVersion: (data: {
    projectId: string;
    number: number;
    title?: string;
    source: 'upload';
    createdById: string;
    files: ExtractedFile[];
    entryPoint: string;
  }) => Promise<PushVersionRow>;
  setLiveVersion: (projectId: string, versionId: string) => Promise<void>;
  quotaChecker?: QuotaChecker;
};

export type PushUser = { id: string; plan: string };

export type PushResult = {
  project: PushProjectRow;
  version: PushVersionRow;
  entryPoint: string;
  created: boolean;
};

export type PushError = QuotaDenied
  | { code: 'SLUG_CONFLICT'; message: string; status: 409; ok: false }
  | { code: 'BAD_INPUT'; message: string; status: 400; ok: false };

function isZipBuffer(buffer: Buffer, filename?: string): boolean {
  if (buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4B && buffer[2] === 0x03 && buffer[3] === 0x04) {
    return true;
  }
  return !!filename && filename.toLowerCase().endsWith('.zip');
}

async function processContent(uploadService: UploadService, content: PushContent): Promise<UploadResult> {
  if (content.kind === 'zip') {
    return uploadService.processZip(content.buffer);
  }
  if (isZipBuffer(content.buffer, content.filename)) {
    return uploadService.processZip(content.buffer);
  }
  return uploadService.processSingleFile(content.filename, content.buffer);
}

/**
 * Create-or-update a project and upload a new version in one call.
 *
 * - If `requestedSlug` matches a project owned by the caller, a new version is pushed to it.
 * - If `requestedSlug` matches a project owned by someone else, returns SLUG_CONFLICT.
 * - Otherwise a new project is created; its slug is derived from `requestedSlug` or `name`,
 *   with a random suffix appended on collision.
 */
export async function pushProject(
  user: PushUser,
  opts: {
    name?: string;
    requestedSlug?: string;
    title?: string;
    content: PushContent;
  },
  deps: PushDeps
): Promise<PushResult | PushError> {
  const quota = deps.quotaChecker ?? unlimitedQuotaChecker;

  const existing = opts.requestedSlug ? await deps.getProjectBySlug(opts.requestedSlug) : null;
  if (existing && existing.ownerId !== user.id) {
    return {
      ok: false,
      code: 'SLUG_CONFLICT',
      status: 409,
      message: `Slug "${opts.requestedSlug}" is already taken by another user`,
    };
  }

  const isCreate = !existing;

  if (isCreate && deps.countUserProjects) {
    const count = await deps.countUserProjects(user.id);
    const check = await quota.canCreateProject({
      userId: user.id,
      plan: user.plan,
      currentProjectCount: count,
    });
    if (!check.ok) return check;
  }

  if (!isCreate && deps.countProjectVersions) {
    const count = await deps.countProjectVersions(existing.id);
    const check = await quota.canAddVersion({
      projectId: existing.id,
      ownerId: existing.ownerId,
      ownerPlan: user.plan,
      currentVersionCount: count,
    });
    if (!check.ok) return check;
  }

  let result: UploadResult;
  try {
    result = await processContent(deps.uploadService, opts.content);
  } catch (err: any) {
    return { ok: false, code: 'BAD_INPUT', status: 400, message: err?.message || 'Upload failed' };
  }

  if (deps.getUserTotalStorageBytes) {
    const currentBytes = await deps.getUserTotalStorageBytes(user.id);
    const uploadBytes = result.files.reduce((sum, f) => sum + f.sizeBytes, 0);
    const check = await quota.canUploadBytes({
      userId: user.id,
      ownerPlan: user.plan,
      currentBytes,
      uploadBytes,
    });
    if (!check.ok) return check;
  }

  let project: PushProjectRow;
  if (existing) {
    project = existing;
  } else {
    const baseName = opts.name?.trim() || 'Untitled';
    let slug = generateSlug(opts.requestedSlug || baseName) || generateSlug(baseName) || 'project';
    while (!(await deps.isSlugAvailable(slug))) {
      slug = appendRandomSuffix(slug);
    }
    project = await deps.createProject({ ownerId: user.id, name: baseName, slug });
  }

  const latestNumber = await deps.getLatestVersionNumber(project.id);
  const number = latestNumber + 1;

  const version = await deps.createVersion({
    projectId: project.id,
    number,
    title: opts.title || `Version ${number}`,
    source: 'upload',
    createdById: user.id,
    files: result.files,
    entryPoint: result.entryPoint,
  });

  await deps.setLiveVersion(project.id, version.id);

  return {
    project,
    version,
    entryPoint: result.entryPoint,
    created: isCreate,
  };
}

export function isPushError(r: PushResult | PushError): r is PushError {
  return typeof (r as PushError).code === 'string' && 'status' in r;
}
