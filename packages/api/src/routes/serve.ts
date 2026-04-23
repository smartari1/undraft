import { Hono } from 'hono';
import { injectSDK, assignElementIds, rewriteAbsolutePaths, type InjectConfig } from '../services/inject.js';
import type { StorageAdapter } from '../storage/interface.js';
import { optionalAuth, type AuthUser } from '../middleware/auth.js';
import { isUserAllowed, canComment as checkCanComment, canUpload as checkCanUpload, canDownload as checkCanDownload, toAccessRole } from '../lib/permissions.js';
import { findEntryPoint } from '../lib/validate.js';

type ServeEnv = {
  Variables: {
    user?: AuthUser;
    getSession: (hash: string) => Promise<AuthUser | null>;
    getProjectBySlug: (slug: string) => Promise<{
      id: string;
      name: string;
      ownerId: string;
      slug: string;
      visibility: string;
      allowedEmails: string[];
      settings: Record<string, unknown>;
      liveVersionId: string | null;
    } | null>;
    getVersionFiles: (versionId: string) => Promise<Array<{
      filePath: string;
      contentHash: string;
      mimeType: string;
    }>>;
    getVersionByNumber: (projectId: string, number: number) => Promise<{ id: string; number: number } | null>;
    getVersionById: (id: string) => Promise<{ id: string; number: number } | null>;
    storage: StorageAdapter;
    overlayUrl: string;
    apiUrl: string;
  };
};

const serve = new Hono<ServeEnv>();

// Handle missing slug explicitly (prevents falling through to dashboard HTML)
serve.get('/project', (c) => c.redirect('/dashboard', 302));
serve.get('/project/', (c) => c.redirect('/dashboard', 302));

// Redirect /project/slug → /project/slug/ (fixes browser relative path resolution)
serve.get('/project/:slug', (c) => {
  const slug = c.req.param('slug');
  const url = new URL(c.req.url);
  return c.redirect(`/project/${slug}/${url.search}`, 301);
});

// Serve project files
serve.get('/project/:slug/*', optionalAuth, handleServe);

async function handleServe(c: any) {
  const slug = c.req.param('slug');
  const getProjectBySlug = c.get('getProjectBySlug');
  const project = await getProjectBySlug(slug);

  if (!project) {
    return c.text('Project not found', 404);
  }

  // Access control
  const user = c.get('user');
  const isOwner = user ? project.ownerId === user.id : false;
  const allowed = user ? isUserAllowed(project.allowedEmails ?? [], user.email) : false;

  if (project.visibility === 'restricted') {
    if (!isOwner && !allowed) {
      const currentPath = new URL(c.req.url).pathname;
      return c.html(accessDeniedPage(!!user, currentPath), 403);
    }
  }

  const settings = (project.settings ?? {}) as Record<string, unknown>;
  const accessRole = project.visibility === 'public'
    ? toAccessRole(settings.publicRole)
    : toAccessRole(settings.restrictedRole);

  // Build permission opts for the overlay UI (actual enforcement happens in API routes)
  const permOpts = { isOwner, visibility: project.visibility || 'public', isAllowed: allowed, isAuthenticated: !!user, accessRole };
  const canCommentBool = checkCanComment(permOpts);
  const canUploadBool = checkCanUpload(permOpts);
  const canDownloadBool = checkCanDownload(permOpts);

  // Determine version
  let versionId: string;
  const vParam = c.req.query('v');

  if (vParam) {
    const parsedVersion = Number(vParam);
    if (!Number.isInteger(parsedVersion) || parsedVersion < 1) {
      return c.text('Invalid version number', 400);
    }
    const getVersionByNumber = c.get('getVersionByNumber');
    const version = await getVersionByNumber(project.id, parsedVersion);
    if (!version) return c.text('Version not found', 404);
    versionId = version.id;
  } else {
    if (!project.liveVersionId) return c.text('No version deployed', 404);
    versionId = project.liveVersionId;
  }

  // Get version files
  const getVersionFiles = c.get('getVersionFiles');
  const files = await getVersionFiles(versionId);

  // Find entry point and compute path prefix (handles ZIPs with subdirectories)
  const filePaths = files.map((f: any) => f.filePath);
  const entryPoint = findEntryPoint(filePaths) || 'index.html';
  const prefix = entryPoint.replace(/index\.html$/, '');

  // Determine requested file path
  const wildcardPath = c.req.path.replace(`/project/${slug}`, '').replace(/^\//, '');
  const requestedPath = wildcardPath ? prefix + wildcardPath : entryPoint;

  // Find file in manifest
  const file = files.find((f: any) => f.filePath === requestedPath);
  if (!file) {
    // SPA fallback: serve entry point for non-file paths
    const indexFile = files.find((f: any) => f.filePath === entryPoint);
    if (indexFile && !wildcardPath.includes('.')) {
      return await serveFile(c, indexFile, project, versionId, { canComment: canCommentBool, canUpload: canUploadBool, canDownload: canDownloadBool });
    }
    return c.text('File not found', 404);
  }

  return await serveFile(c, file, project, versionId, { canComment: canCommentBool, canUpload: canUploadBool, canDownload: canDownloadBool });
}

async function serveFile(c: any, file: { filePath: string; contentHash: string; mimeType: string }, project: any, versionId: string, perms: { canComment: boolean; canUpload: boolean; canDownload: boolean }) {
  const storage: StorageAdapter = c.get('storage');
  const blob = await storage.get(file.contentHash);

  if (!blob) {
    return c.text('File not found in storage', 500);
  }

  const isHtml = file.mimeType === 'text/html';

  if (isHtml) {
    let html = blob.data.toString('utf-8');

    // Rewrite absolute paths to relative so the trailing-slash base URL resolves them
    // e.g. src="/assets/main.js" → src="assets/main.js" → resolved to /project/{slug}/assets/main.js
    html = rewriteAbsolutePaths(html);

    const noOverlay = c.req.query('no-overlay') !== undefined;
    if (!noOverlay) {
      const getVersionById = c.get('getVersionById');
      const version = await getVersionById(versionId);
      const user = c.get('user');
      const isOwner = user ? project.ownerId === user.id : false;

      html = assignElementIds(html);
      html = injectSDK(html, {
        projectId: project.id,
        projectSlug: project.slug,
        projectName: project.name,
        versionNumber: version?.number || 1,
        versionId,
        overlayUrl: c.get('overlayUrl') || '/overlay.js',
        apiUrl: c.get('apiUrl') || '/api',
        isOwner,
        canComment: perms.canComment,
        canUpload: perms.canUpload,
        canDownload: perms.canDownload,
        canEdit: perms.canUpload,
        userId: user?.id || null,
        userName: user?.name || null,
        userAvatar: user?.avatarUrl || null,
        visibility: project.visibility,
        ga4MeasurementId: process.env.GA4_MEASUREMENT_ID,
      });
    }

    return c.html(html, 200, {
      'Cache-Control': 'public, max-age=60',
    });
  }

  // Non-HTML: long cache
  return new Response(new Uint8Array(blob.data), {
    status: 200,
    headers: {
      'Content-Type': file.mimeType,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}

function accessDeniedPage(isAuthenticated: boolean, redirectPath: string): string {
  const message = isAuthenticated
    ? 'You do not have permission to view this project. The project owner has restricted access to specific people.'
    : 'This project is restricted. Please sign in with an authorized account to view it.';

  const signInUrl = `/api/auth/google?redirect=${encodeURIComponent(redirectPath)}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Access Denied - Undraft</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #f9fafb;
      color: #111827;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 24px;
    }
    .container {
      text-align: center;
      max-width: 420px;
    }
    .lock-icon {
      width: 64px;
      height: 64px;
      margin: 0 auto 24px;
      color: #6366f1;
    }
    h1 {
      font-size: 24px;
      font-weight: 700;
      margin-bottom: 12px;
    }
    p {
      font-size: 16px;
      color: #6b7280;
      line-height: 1.5;
      margin-bottom: 24px;
    }
    a {
      display: inline-block;
      padding: 10px 24px;
      background: #6366f1;
      color: #fff;
      border-radius: 8px;
      text-decoration: none;
      font-weight: 500;
      font-size: 14px;
    }
    a:hover { background: #4f46e5; }
  </style>
</head>
<body>
  <div class="container">
    <svg class="lock-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2"/>
      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
    </svg>
    <h1>Access Denied</h1>
    <p>${message}</p>
    ${!isAuthenticated ? `<a href="${signInUrl}">Sign in with Google</a>` : '<a href="/">Go to Undraft</a>'}
  </div>
</body>
</html>`;
}

export { serve };
