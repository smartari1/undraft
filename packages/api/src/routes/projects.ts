import { Hono } from 'hono';
import { requireAuth, type AuthUser } from '../middleware/auth.js';
import { generateSlug, appendRandomSuffix } from '../lib/slug.js';
import { normalizeAllowedEmails } from '../lib/permissions.js';
import type { QuotaChecker } from '../quotas/checker.js';

export type Project = {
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

type ProjectsEnv = {
  Variables: {
    user: AuthUser;
    getSession: (hash: string) => Promise<AuthUser | null>;
    createProject: (data: {
      ownerId: string;
      name: string;
      slug: string;
      description?: string;
    }) => Promise<Project>;
    listProjects: (ownerId: string) => Promise<Project[]>;
    getProjectBySlug: (slug: string) => Promise<Project | null>;
    updateProject: (
      id: string,
      data: { name?: string; slug?: string; description?: string; visibility?: string; allowedEmails?: string[]; settings?: Record<string, unknown> }
    ) => Promise<Project>;
    deleteProject: (id: string) => Promise<void>;
    isSlugAvailable: (slug: string) => Promise<boolean>;
    isSlugAvailableExcluding: (slug: string, excludeProjectId: string) => Promise<boolean>;
    countUserProjects: (ownerId: string) => Promise<number>;
    quotaChecker: QuotaChecker;
  };
};

const projects = new Hono<ProjectsEnv>();

// Create project
projects.post('/', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json<{ name: string; slug?: string; description?: string }>();

  if (!body.name || body.name.trim().length === 0) {
    return c.json({ error: 'Project name is required' }, 400);
  }

  // Check plan-based project limit via injected quota checker (unlimited in OSS, plan-gated in cloud).
  const countUserProjects = c.get('countUserProjects');
  const quotaChecker = c.get('quotaChecker');
  if (countUserProjects && quotaChecker) {
    const projectCount = await countUserProjects(user.id);
    const check = await quotaChecker.canCreateProject({
      userId: user.id,
      plan: user.plan,
      currentProjectCount: projectCount,
    });
    if (!check.ok) {
      const { ok: _ok, status, message, ...rest } = check;
      return c.json({ error: message, ...rest }, status as any);
    }
  }

  // Generate or validate slug
  let slug = body.slug ? generateSlug(body.slug) : generateSlug(body.name);
  const isSlugAvailable = c.get('isSlugAvailable');
  if (isSlugAvailable) {
    if (!(await isSlugAvailable(slug))) {
      slug = appendRandomSuffix(slug);
    }
  }

  const createProject = c.get('createProject');
  const project = await createProject({
    ownerId: user.id,
    name: body.name.trim(),
    slug,
    description: body.description,
  });

  return c.json({ project }, 201);
});

// List user's projects
projects.get('/', requireAuth, async (c) => {
  const user = c.get('user');
  const listProjects = c.get('listProjects');
  const projectList = await listProjects(user.id);
  return c.json({ projects: projectList });
});

// Get project by slug
projects.get('/:slug', requireAuth, async (c) => {
  const slug = c.req.param('slug');
  const getProjectBySlug = c.get('getProjectBySlug');
  const project = await getProjectBySlug(slug);

  if (!project) {
    return c.json({ error: 'Project not found' }, 404);
  }

  // Check ownership
  const user = c.get('user');
  if (project.ownerId !== user.id) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  return c.json({ project });
});

// Update project
projects.patch('/:slug', requireAuth, async (c) => {
  const slug = c.req.param('slug');
  const getProjectBySlug = c.get('getProjectBySlug');
  const project = await getProjectBySlug(slug);

  if (!project) {
    return c.json({ error: 'Project not found' }, 404);
  }

  const user = c.get('user');
  if (project.ownerId !== user.id) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const body = await c.req.json();

  // Validate visibility
  if (body.visibility !== undefined && body.visibility !== 'public' && body.visibility !== 'restricted') {
    return c.json({ error: 'Visibility must be "public" or "restricted"' }, 400);
  }

  // Regenerate slug when name changes
  let newSlug: string | undefined;
  if (body.name && body.name.trim() !== project.name) {
    const candidateSlug = generateSlug(body.name);
    if (candidateSlug !== project.slug) {
      const isSlugAvailableExcluding = c.get('isSlugAvailableExcluding');
      if (await isSlugAvailableExcluding(candidateSlug, project.id)) {
        newSlug = candidateSlug;
      } else {
        newSlug = appendRandomSuffix(candidateSlug);
      }
    }
  }

  const updateProject = c.get('updateProject');
  const updated = await updateProject(project.id, {
    name: body.name,
    slug: newSlug,
    description: body.description,
    visibility: body.visibility,
    allowedEmails: body.allowedEmails !== undefined ? normalizeAllowedEmails(body.allowedEmails) : undefined,
    settings: body.settings,
  });

  return c.json({ project: updated });
});

// Delete project
projects.delete('/:slug', requireAuth, async (c) => {
  const slug = c.req.param('slug');
  const getProjectBySlug = c.get('getProjectBySlug');
  const project = await getProjectBySlug(slug);

  if (!project) {
    return c.json({ error: 'Project not found' }, 404);
  }

  const user = c.get('user');
  if (project.ownerId !== user.id) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const deleteProject = c.get('deleteProject');
  await deleteProject(project.id);

  return c.json({ ok: true });
});

export { projects };
