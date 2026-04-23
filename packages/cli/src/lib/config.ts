import { readFileSync, writeFileSync, mkdirSync, existsSync, chmodSync, unlinkSync } from 'fs';
import { homedir } from 'os';
import { join, resolve } from 'path';

const DEFAULT_API = 'https://undraft.page';

export type GlobalConfig = {
  token: string;
  email?: string;
  apiUrl: string;
  keyId?: string;
};

export type ProjectPin = {
  slug: string;
  projectId: string;
  apiUrl: string;
};

function globalConfigDir(): string {
  return process.env.UNDRAFT_CONFIG_HOME || join(homedir(), '.undraft');
}

function globalConfigPath(): string {
  return join(globalConfigDir(), 'config.json');
}

export function readGlobalConfig(): GlobalConfig | null {
  const path = globalConfigPath();
  if (!existsSync(path)) return null;
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf-8'));
    if (!parsed.token) return null;
    return { apiUrl: DEFAULT_API, ...parsed };
  } catch {
    return null;
  }
}

export function writeGlobalConfig(cfg: GlobalConfig): void {
  const dir = globalConfigDir();
  mkdirSync(dir, { recursive: true });
  const path = globalConfigPath();
  writeFileSync(path, JSON.stringify(cfg, null, 2) + '\n');
  try { chmodSync(path, 0o600); } catch { /* best-effort */ }
}

export function deleteGlobalConfig(): void {
  const path = globalConfigPath();
  if (existsSync(path)) unlinkSync(path);
}

/**
 * Resolve the API URL with precedence: CLI flag > env > project pin > global config > default.
 */
export function resolveApiUrl(flagApiUrl?: string, pin?: ProjectPin | null, global?: GlobalConfig | null): string {
  return (
    flagApiUrl
    || process.env.UNDRAFT_API_URL
    || pin?.apiUrl
    || global?.apiUrl
    || DEFAULT_API
  );
}

// ── Per-cwd project pin (./.undraft/project) ──

function projectDir(cwd: string = process.cwd()): string {
  return join(cwd, '.undraft');
}

function projectPinPath(cwd: string = process.cwd()): string {
  return join(projectDir(cwd), 'project');
}

export function readProjectPin(cwd: string = process.cwd()): ProjectPin | null {
  const path = projectPinPath(cwd);
  if (!existsSync(path)) return null;
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf-8'));
    if (!parsed.slug || !parsed.projectId) return null;
    return {
      slug: parsed.slug,
      projectId: parsed.projectId,
      apiUrl: parsed.apiUrl || DEFAULT_API,
    };
  } catch {
    return null;
  }
}

export function writeProjectPin(pin: ProjectPin, cwd: string = process.cwd()): void {
  const dir = projectDir(cwd);
  mkdirSync(dir, { recursive: true });
  writeFileSync(projectPinPath(cwd), JSON.stringify(pin, null, 2) + '\n');
}

export function deleteProjectPin(cwd: string = process.cwd()): void {
  const path = projectPinPath(cwd);
  if (existsSync(path)) unlinkSync(path);
}

export { DEFAULT_API };
export { resolve as resolvePath };
