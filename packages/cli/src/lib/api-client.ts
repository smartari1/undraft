import { randomUUID } from 'crypto';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
    public readonly body?: any,
  ) {
    super(message);
  }
}

export type PublishResponse = {
  url: string;
  slug: string;
  projectId: string;
  versionId: string;
  versionNumber: number;
  entryPoint: string;
  created?: boolean;
};

export type ProjectSummary = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  url: string;
  liveVersionId: string | null;
  visibility: string;
  createdAt: string;
  updatedAt: string;
};

export class ApiClient {
  constructor(
    private readonly baseUrl: string,
    private readonly token: string,
  ) {}

  private async request<T>(
    path: string,
    init: RequestInit & { idempotent?: boolean } = {},
  ): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${this.token}`);
    if (init.idempotent) headers.set('Idempotency-Key', randomUUID());

    const res = await fetch(`${this.baseUrl}${path}`, { ...init, headers });
    const text = await res.text();
    let body: any = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = text; }

    if (!res.ok) {
      const message = body?.error || `HTTP ${res.status}`;
      throw new ApiError(res.status, message, body?.code, body);
    }
    return body as T;
  }

  whoami(): Promise<{ id: string; email: string; name: string; plan: string }> {
    return this.request('/api/v1/whoami');
  }

  publish(opts: {
    body: FormData;
    slug?: string;
    toExistingSlug?: boolean;
  }): Promise<PublishResponse> {
    const path = opts.toExistingSlug && opts.slug
      ? `/api/v1/projects/${encodeURIComponent(opts.slug)}/versions`
      : '/api/v1/projects';
    return this.request(path, { method: 'POST', body: opts.body, idempotent: true });
  }

  listProjects(): Promise<{ projects: ProjectSummary[] }> {
    return this.request('/api/v1/projects');
  }

  getProject(slug: string): Promise<{ project: ProjectSummary }> {
    return this.request(`/api/v1/projects/${encodeURIComponent(slug)}`);
  }

  deleteProject(slug: string): Promise<{ ok: true }> {
    return this.request(`/api/v1/projects/${encodeURIComponent(slug)}`, { method: 'DELETE' });
  }
}

// ── Device-code flow (unauthenticated) ──

export type DeviceCodeResponse = {
  device_code: string;
  user_code: string;
  verification_uri: string;
  verification_uri_complete: string;
  expires_in: number;
  interval: number;
};

export async function requestDeviceCode(baseUrl: string): Promise<DeviceCodeResponse> {
  const res = await fetch(`${baseUrl}/api/v1/auth/device/code`, { method: 'POST' });
  if (!res.ok) throw new ApiError(res.status, `Could not start device flow (HTTP ${res.status})`);
  return res.json();
}

export async function pollDeviceToken(
  baseUrl: string,
  deviceCode: string,
): Promise<{ token?: string; error?: string }> {
  const res = await fetch(`${baseUrl}/api/v1/auth/device/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ device_code: deviceCode }),
  });
  const body = await res.json().catch(() => ({}));
  if (res.ok && body.token) return { token: body.token };
  return { error: body.error || `http_${res.status}` };
}
