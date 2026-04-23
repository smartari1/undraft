import { Hono } from 'hono';
import { requireAuth, optionalAuth, type AuthUser } from '../middleware/auth.js';
import { isUserAllowed, canComment as checkCanComment, toAccessRole } from '../lib/permissions.js';

export type Comment = {
  id: string;
  projectId: string;
  versionId: string | null;
  authorId: string;
  authorName: string;
  authorAvatar: string | null;
  body: string;
  parentId: string | null;
  resolved: boolean;
  anchor: any;
  createdAt: Date;
  updatedAt: Date;
};

type CommentsEnv = {
  Variables: {
    user: AuthUser;
    getSession: (hash: string) => Promise<AuthUser | null>;
    getProjectBySlug: (slug: string) => Promise<{ id: string; ownerId: string; visibility: string; allowedEmails: string[]; settings: Record<string, unknown> } | null>;
    createComment: (data: {
      projectId: string;
      authorId: string;
      body: string;
      anchor?: any;
      parentId?: string;
      versionId?: string;
    }) => Promise<Comment>;
    listComments: (projectId: string, versionId?: string) => Promise<Comment[]>;
    updateComment: (id: string, data: { body?: string; resolved?: boolean }) => Promise<Comment>;
    deleteComment: (id: string) => Promise<void>;
    getComment: (id: string) => Promise<Comment | null>;
    broadcastToRoom: (projectId: string, event: string, data: any) => void;
  };
};

const comments = new Hono<CommentsEnv>();

// Create comment
comments.post('/', requireAuth, async (c) => {
  const slug = c.req.param('slug')!;
  const user = c.get('user');
  const getProjectBySlug = c.get('getProjectBySlug');

  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);

  // Permission check
  const isOwner = project.ownerId === user.id;
  const settings = (project.settings ?? {}) as Record<string, unknown>;
  const accessRole = project.visibility === 'public'
    ? toAccessRole(settings.publicRole)
    : toAccessRole(settings.restrictedRole);
  const isAllowed = isUserAllowed(project.allowedEmails ?? [], user.email);

  if (!checkCanComment({ isOwner, visibility: project.visibility || 'public', isAllowed, isAuthenticated: true, accessRole })) {
    return c.json({ error: 'Comments are disabled for this project' }, 403);
  }

  const body = await c.req.json<{ body: string; anchor?: any; parentId?: string; versionId?: string }>();

  if (!body.body || body.body.trim().length === 0) {
    return c.json({ error: 'Comment body is required' }, 400);
  }

  const createComment = c.get('createComment');
  const comment = await createComment({
    projectId: project.id,
    authorId: user.id,
    body: body.body.trim(),
    anchor: body.anchor,
    parentId: body.parentId,
    versionId: body.versionId,
  });

  // Broadcast to room
  const broadcast = c.get('broadcastToRoom');
  if (broadcast) {
    broadcast(project.id, 'comment:created', comment);
  }

  return c.json({ comment }, 201);
});

// List comments
comments.get('/', optionalAuth, async (c) => {
  const slug = c.req.param('slug')!;
  const getProjectBySlug = c.get('getProjectBySlug');

  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);

  // Access control for restricted projects
  if (project.visibility === 'restricted') {
    const user = c.get('user');
    const isOwner = user ? project.ownerId === user.id : false;
    const allowed = user ? isUserAllowed(project.allowedEmails ?? [], user.email) : false;
    if (!isOwner && !allowed) {
      return c.json({ error: 'Access denied' }, 403);
    }
  }

  const versionId = c.req.query('versionId');
  const listComments = c.get('listComments');
  const commentList = await listComments(project.id, versionId || undefined);

  return c.json({ comments: commentList });
});

// Update comment
comments.patch('/:id', requireAuth, async (c) => {
  const commentId = c.req.param('id')!;
  const user = c.get('user');
  const slug = c.req.param('slug')!;
  const getProjectBySlug = c.get('getProjectBySlug');

  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);

  const getComment = c.get('getComment');
  const existing = await getComment(commentId);
  if (!existing) return c.json({ error: 'Comment not found' }, 404);

  // Only author or project owner can update
  if (existing.authorId !== user.id && project.ownerId !== user.id) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const body = await c.req.json<{ body?: string; resolved?: boolean }>();
  const updateComment = c.get('updateComment');
  const updated = await updateComment(commentId, body);

  const broadcast = c.get('broadcastToRoom');
  if (broadcast) {
    broadcast(project.id, 'comment:updated', updated);
  }

  return c.json({ comment: updated });
});

// Delete comment
comments.delete('/:id', requireAuth, async (c) => {
  const commentId = c.req.param('id')!;
  const user = c.get('user');
  const slug = c.req.param('slug')!;
  const getProjectBySlug = c.get('getProjectBySlug');

  const project = await getProjectBySlug(slug);
  if (!project) return c.json({ error: 'Project not found' }, 404);

  const getComment = c.get('getComment');
  const existing = await getComment(commentId);
  if (!existing) return c.json({ error: 'Comment not found' }, 404);

  if (existing.authorId !== user.id && project.ownerId !== user.id) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const deleteComment = c.get('deleteComment');
  await deleteComment(commentId);

  const broadcast = c.get('broadcastToRoom');
  if (broadcast) {
    broadcast(project.id, 'comment:deleted', { id: commentId });
  }

  return c.json({ ok: true });
});

export { comments };
