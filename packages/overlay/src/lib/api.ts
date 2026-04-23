import { getConfig } from './config.js';

async function apiFetch(path: string, options?: RequestInit) {
  const config = getConfig();
  const url = `${config.apiUrl}${path}`;
  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  if (!res.ok) {
    throw new Error(`API error: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

// Versions
export function listVersions(slug: string) {
  return apiFetch(`/projects/${slug}/versions`);
}

export function getVersion(slug: string, number: number) {
  return apiFetch(`/projects/${slug}/versions/${number}`);
}

export function rollbackVersion(slug: string, versionNumber: number) {
  return apiFetch(`/projects/${slug}/versions/${versionNumber}/rollback`, {
    method: 'POST',
  });
}

export async function uploadVersion(slug: string, file: File, title?: string) {
  const config = getConfig();
  const formData = new FormData();
  formData.append('file', file);
  if (title) formData.append('title', title);

  const res = await fetch(`${config.apiUrl}/projects/${slug}/versions`, {
    method: 'POST',
    credentials: 'include',
    body: formData,
    // Do NOT set Content-Type — browser sets multipart boundary automatically
  });
  if (!res.ok) throw new Error(`API error: ${res.status} ${res.statusText}`);
  return res.json();
}

// Comments
export function listComments(slug: string, versionId?: string) {
  const query = versionId ? `?versionId=${encodeURIComponent(versionId)}` : '';
  return apiFetch(`/projects/${slug}/comments${query}`);
}

export function createComment(slug: string, body: string, anchor?: any, parentId?: string, versionId?: string) {
  return apiFetch(`/projects/${slug}/comments`, {
    method: 'POST',
    body: JSON.stringify({
      body,
      anchor,
      ...(parentId ? { parentId } : {}),
      ...(versionId ? { versionId } : {}),
    }),
  });
}

export function resolveComment(slug: string, commentId: string) {
  return apiFetch(`/projects/${slug}/comments/${commentId}`, {
    method: 'PATCH',
    body: JSON.stringify({ resolved: true }),
  });
}

// Project settings
export function getProject(slug: string) {
  return apiFetch(`/projects/${slug}`);
}

export function updateProject(slug: string, data: { name?: string; visibility?: string; allowedEmails?: string[]; settings?: Record<string, unknown> }) {
  return apiFetch(`/projects/${slug}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

// Text editing
export function applyTextEdit(slug: string, fId: string, newText: string, versionId: string) {
  return apiFetch(`/projects/${slug}/text-edits`, {
    method: 'POST',
    body: JSON.stringify({ fId, newText, versionId }),
  });
}

// Analytics
export function postAnalyticsEvents(slug: string, events: any[]) {
  return apiFetch(`/projects/${slug}/analytics/events`, {
    method: 'POST',
    body: JSON.stringify({ events }),
  });
}

export function getAnalyticsSummary(slug: string) {
  return apiFetch(`/projects/${slug}/analytics/summary`);
}

export function getAnalyticsSessions(slug: string) {
  return apiFetch(`/projects/${slug}/analytics/sessions`);
}
