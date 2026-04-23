export type OutputMode = 'default' | 'json' | 'verbose';

export type GlobalFlags = {
  json: boolean;
  verbose: boolean;
  apiUrl?: string;
  yes: boolean;
  help: boolean;
  version: boolean;
};

export function outputMode(flags: GlobalFlags): OutputMode {
  if (flags.json) return 'json';
  if (flags.verbose) return 'verbose';
  return 'default';
}

export function logInfo(msg: string, flags: GlobalFlags): void {
  if (flags.json) return;
  process.stderr.write(`${msg}\n`);
}

export function logErr(msg: string): void {
  process.stderr.write(`${msg}\n`);
}

export function printJson(obj: unknown): void {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

export function printUrl(url: string): void {
  process.stdout.write(`${url}\n`);
}

// Friendly formatting for errors returned by the API.
export function formatApiError(err: { status?: number; code?: string; message: string; body?: any }): string {
  if (err.code === 'PLAN_LIMIT_PROJECTS') {
    const limit = err.body?.limit ?? '';
    return [
      `✗ Plan limit: ${err.body?.currentCount ?? ''}/${limit} projects used.`,
      `  → Delete one:  undraft delete <slug>`,
      `  → See yours:   undraft list`,
      `  → Upgrade:     undraft upgrade`,
    ].join('\n');
  }
  if (err.code === 'PLAN_LIMIT_VERSIONS') {
    return [
      `✗ Plan limit: ${err.body?.currentCount ?? ''}/${err.body?.limit ?? ''} versions in this project.`,
      `  → Upgrade: undraft upgrade`,
    ].join('\n');
  }
  if (err.code === 'PLAN_LIMIT_STORAGE') {
    return `✗ Storage limit exceeded. ${err.message}`;
  }
  if (err.code === 'SLUG_CONFLICT') {
    return [
      `✗ ${err.message}`,
      `  → Try a different --slug, or drop the flag to auto-generate.`,
    ].join('\n');
  }
  if (err.status === 401) {
    return [
      `✗ Not authenticated.`,
      `  → Run:  undraft login`,
    ].join('\n');
  }
  if (err.status === 403) {
    return `✗ Forbidden: ${err.message}`;
  }
  if (err.status === 404) {
    return `✗ Not found: ${err.message}`;
  }
  return `✗ ${err.message}`;
}
