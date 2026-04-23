const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(error.error || res.statusText);
  }

  return res.json();
}

// Auth
export const getMe = () => apiFetch<{ user: any }>('/auth/me');
export const logout = () => apiFetch('/auth/logout', { method: 'POST' });
export const loginWithOneTap = (credential: string) =>
  apiFetch<{ user: any }>('/auth/google/one-tap', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  });

// Projects
export const listProjects = () => apiFetch<{ projects: any[] }>('/projects');
export const getProject = (slug: string) => apiFetch<{ project: any }>(`/projects/${slug}`);
export const createProject = (data: { name: string; description?: string }) =>
  apiFetch<{ project: any }>('/projects', { method: 'POST', body: JSON.stringify(data) });
export const updateProject = (slug: string, data: Record<string, unknown>) =>
  apiFetch<{ project: any }>(`/projects/${slug}`, { method: 'PATCH', body: JSON.stringify(data) });
export const deleteProject = (slug: string) =>
  apiFetch(`/projects/${slug}`, { method: 'DELETE' });

// Versions
export const listVersions = (slug: string) =>
  apiFetch<{ versions: any[] }>(`/projects/${slug}/versions`);
export const uploadVersion = async (slug: string, file: File, title?: string) => {
  const formData = new FormData();
  formData.append('file', file);
  if (title) formData.append('title', title);

  const res = await fetch(`${API_BASE}/projects/${slug}/versions`, {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(error.error || res.statusText);
  }

  return res.json();
};

// Comments
export const listComments = (slug: string, versionId?: string) => {
  const query = versionId ? `?versionId=${encodeURIComponent(versionId)}` : '';
  return apiFetch<{ comments: any[] }>(`/projects/${slug}/comments${query}`);
};
export const createComment = (slug: string, body: string, anchor?: any) =>
  apiFetch(`/projects/${slug}/comments`, { method: 'POST', body: JSON.stringify({ body, anchor }) });
export const resolveComment = (slug: string, commentId: string) =>
  apiFetch(`/projects/${slug}/comments/${commentId}`, {
    method: 'PATCH',
    body: JSON.stringify({ resolved: true }),
  });

// Diff
export const getVersionDiff = (slug: string, from: number, to: number) =>
  apiFetch<{ diffs: any[] }>(`/projects/${slug}/versions/${from}/diff/${to}`);

// Rollback
export const rollbackVersion = (slug: string, number: number) =>
  apiFetch(`/projects/${slug}/versions/${number}/rollback`, { method: 'POST' });

// Admin
export const getAdminUsers = async (password: string) => {
  const res = await fetch(`${API_BASE}/admin/users`, {
    headers: { 'Authorization': `Bearer ${password}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json() as Promise<{
    users: Array<{
      id: string;
      email: string;
      name: string;
      avatarUrl: string | null;
      plan: string | null;
      createdAt: string | null;
      projectCount: number;
    }>;
  }>;
};

export const updateUserPlan = async (password: string, userId: string, plan: string) => {
  const res = await fetch(`${API_BASE}/admin/users/${userId}/plan`, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${password}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ plan }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json() as Promise<{ ok: boolean; plan: string }>;
};

// Analytics
export const getAnalyticsSummary = (slug: string) =>
  apiFetch<{ summary: any }>(`/projects/${slug}/analytics/summary`);
export const getAnalyticsSessions = (slug: string) =>
  apiFetch<{ sessions: any[] }>(`/projects/${slug}/analytics/sessions`);
export const getAnalyticsHeatmap = (slug: string) =>
  apiFetch<{ heatmap: any[] }>(`/projects/${slug}/analytics/heatmap`);

// API keys
export type ApiKeySummary = {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  createdAt: string;
};
export const listApiKeys = () => apiFetch<{ keys: ApiKeySummary[] }>('/keys');
export const createApiKey = (name: string) =>
  apiFetch<{ key: ApiKeySummary; token: string }>('/keys', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
export const revokeApiKey = (id: string) =>
  apiFetch<{ ok: true }>(`/keys/${id}`, { method: 'DELETE' });

// Device authorization (for the CLI)
export const lookupDeviceCode = (userCode: string) =>
  apiFetch<{ expiresAt: string; approved: boolean; expired: boolean }>(
    `/v1/auth/device/lookup?user_code=${encodeURIComponent(userCode)}`
  );
export const approveDeviceCode = (userCode: string) =>
  apiFetch<{ ok: true }>('/v1/auth/device/approve', {
    method: 'POST',
    body: JSON.stringify({ user_code: userCode }),
  });

// Billing
export const getBillingPlans = () => apiFetch<{ plans: any[] }>('/billing/plans');
