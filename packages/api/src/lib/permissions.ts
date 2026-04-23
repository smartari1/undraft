/**
 * Normalizes allowedEmails from DB (handles legacy {email, role} objects).
 * Returns a flat array of lowercase email strings.
 */
export function normalizeAllowedEmails(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === 'string') return item.toLowerCase();
      if (item && typeof item === 'object' && typeof item.email === 'string') {
        return item.email.toLowerCase();
      }
      return null;
    })
    .filter((e): e is string => e !== null);
}

/**
 * Checks whether a user's email is in the allowed list.
 */
export function isUserAllowed(emails: string[], email: string): boolean {
  const normalized = email.toLowerCase();
  return emails.some((e) => e.toLowerCase() === normalized);
}

export type AccessRole = 'viewer' | 'commenter' | 'editor';

const VALID_ROLES = new Set<string>(['viewer', 'commenter', 'editor']);

/** Safely coerce an unknown settings value to a valid AccessRole. */
export function toAccessRole(value: unknown): AccessRole {
  return typeof value === 'string' && VALID_ROLES.has(value) ? value as AccessRole : 'commenter';
}

/** Role hierarchy: editor > commenter > viewer */
const ROLE_LEVEL: Record<AccessRole, number> = { viewer: 0, commenter: 1, editor: 2 };

function hasRoleLevel(accessRole: AccessRole, required: AccessRole): boolean {
  return ROLE_LEVEL[accessRole] >= ROLE_LEVEL[required];
}

interface PermissionOpts {
  isOwner: boolean;
  visibility: string;
  isAllowed: boolean;
  isAuthenticated: boolean;
  accessRole: AccessRole;
}

function checkAccess(opts: PermissionOpts, requiredRole: AccessRole, requireAuth = true): boolean {
  if (opts.isOwner) return true;
  if (!hasRoleLevel(opts.accessRole, requiredRole)) return false;
  if (opts.visibility === 'public') return requireAuth ? opts.isAuthenticated : true;
  if (opts.visibility === 'restricted') return opts.isAllowed;
  return false;
}

/**
 * Determines whether the user can comment.
 * For public projects, returns true based on role alone (UI shows login prompt).
 * Requires at least 'commenter' role (editor also qualifies).
 */
export function canComment(opts: PermissionOpts): boolean {
  return checkAccess(opts, 'commenter', false);
}

/**
 * Determines whether the user can upload new versions.
 * Requires 'editor' role.
 */
export function canUpload(opts: PermissionOpts): boolean {
  return checkAccess(opts, 'editor');
}

/**
 * Determines whether the user can download version files.
 * Requires 'editor' role.
 */
export function canDownload(opts: PermissionOpts): boolean {
  return checkAccess(opts, 'editor');
}
