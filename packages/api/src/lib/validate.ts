import { extname } from 'path';

// Dangerous executables and scripts — hard reject
const BLOCKED_EXTENSIONS = new Set([
  '.exe', '.dll', '.so', '.dylib', '.app',    // executables/libraries
  '.sh', '.bat', '.cmd', '.ps1', '.com',       // scripts
  '.msi', '.deb', '.rpm',                       // installers
  '.jar', '.class',                              // java
]);

// Dangerous/secret files — hard reject
const BLOCKED_PATTERNS = ['.env', '.htaccess', '.htpasswd'];

// Harmless metadata files — silently skip (not stored, no error)
const SKIP_PATTERNS = [
  '__MACOSX/', '.DS_Store', '.git/', 'node_modules/', 'Thumbs.db',
];

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB per file

export type ValidationResult =
  | { valid: true }
  | { valid: false; reason: string };

export function shouldSkipFile(filePath: string): boolean {
  for (const pattern of SKIP_PATTERNS) {
    if (filePath.includes(pattern) || filePath.startsWith(pattern.replace('/', ''))) {
      return true;
    }
  }
  return false;
}

export function validateFileEntry(filePath: string, sizeBytes: number): ValidationResult {
  // Check blocked patterns (dangerous/secret files)
  for (const pattern of BLOCKED_PATTERNS) {
    if (filePath.includes(pattern) || filePath.startsWith(pattern.replace('/', ''))) {
      return { valid: false, reason: `Blocked path pattern: ${pattern}` };
    }
  }

  // Check blocked extensions (executables/scripts)
  const ext = extname(filePath).toLowerCase();
  if (ext && BLOCKED_EXTENSIONS.has(ext)) {
    return { valid: false, reason: `Disallowed file extension: ${ext}` };
  }

  // Check file size
  if (sizeBytes > MAX_FILE_SIZE) {
    return { valid: false, reason: `File exceeds max size (${MAX_FILE_SIZE} bytes): ${filePath}` };
  }

  return { valid: true };
}

export function findEntryPoint(files: string[]): string | null {
  // Check root index.html first
  if (files.includes('index.html')) return 'index.html';

  // Check common build output directories
  const prefixes = ['dist/', 'build/', 'public/', 'out/'];
  for (const prefix of prefixes) {
    const candidate = `${prefix}index.html`;
    if (files.includes(candidate)) return candidate;
  }

  // Check for any index.html one level deep
  for (const file of files) {
    const parts = file.split('/');
    if (parts.length === 2 && parts[1] === 'index.html') {
      return file;
    }
  }

  return null;
}
