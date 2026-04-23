import { readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { join, relative, sep, posix } from 'path';
import JSZip from 'jszip';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_BYTES = 50 * 1024 * 1024;

const ALWAYS_SKIP = new Set([
  '.git',
  'node_modules',
  '.DS_Store',
  '__MACOSX',
  '.undraft',
  'Thumbs.db',
]);

function matchesPattern(path: string, pattern: string): boolean {
  // Minimal gitignore-ish matcher: supports exact names, leading `**/`, trailing `/`, and `*` glob within a segment.
  const clean = pattern.trim();
  if (!clean || clean.startsWith('#')) return false;
  const isDir = clean.endsWith('/');
  const normalized = isDir ? clean.slice(0, -1) : clean;
  const segments = path.split('/');
  const patternSegments = normalized.split('/');

  if (patternSegments[0] === '**') {
    const rest = patternSegments.slice(1);
    for (let i = 0; i <= segments.length - rest.length; i++) {
      if (rest.every((p, j) => globMatch(segments[i + j], p))) return true;
    }
    return false;
  }
  if (patternSegments.length === 1) {
    // Match against any segment
    return segments.some((s) => globMatch(s, patternSegments[0]));
  }
  if (patternSegments.length > segments.length) return false;
  return patternSegments.every((p, i) => globMatch(segments[i], p));
}

function globMatch(segment: string, pattern: string): boolean {
  if (pattern === '*') return true;
  if (!pattern.includes('*')) return segment === pattern;
  const re = new RegExp('^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
  return re.test(segment);
}

function loadIgnorePatterns(root: string): string[] {
  const undraftignore = join(root, '.undraftignore');
  if (existsSync(undraftignore)) {
    return readFileSync(undraftignore, 'utf-8').split('\n').map((l) => l.trim()).filter(Boolean);
  }
  const gitignore = join(root, '.gitignore');
  if (existsSync(gitignore)) {
    return readFileSync(gitignore, 'utf-8').split('\n').map((l) => l.trim()).filter(Boolean);
  }
  return [];
}

function walk(root: string, extra: string[], relativePath = ''): string[] {
  const out: string[] = [];
  const entries = readdirSync(join(root, relativePath), { withFileTypes: true });
  for (const entry of entries) {
    if (ALWAYS_SKIP.has(entry.name)) continue;
    const rel = relativePath ? `${relativePath}/${entry.name}` : entry.name;
    const posixRel = rel.split(sep).join(posix.sep);
    if (extra.some((p) => matchesPattern(posixRel, p))) continue;
    if (entry.isDirectory()) {
      out.push(...walk(root, extra, rel));
    } else if (entry.isFile()) {
      out.push(posixRel);
    }
  }
  return out;
}

export type ArchiveResult = {
  buffer: Buffer;
  fileCount: number;
  totalBytes: number;
};

export async function archiveDirectory(rootPath: string): Promise<ArchiveResult> {
  const stat = statSync(rootPath);
  if (!stat.isDirectory()) throw new Error(`Not a directory: ${rootPath}`);

  const ignorePatterns = loadIgnorePatterns(rootPath);
  const files = walk(rootPath, ignorePatterns);
  if (files.length === 0) throw new Error(`No files to publish in ${rootPath}`);

  const zip = new JSZip();
  let totalBytes = 0;

  for (const rel of files) {
    const abs = join(rootPath, ...rel.split(posix.sep));
    const st = statSync(abs);
    if (st.size > MAX_FILE_BYTES) {
      throw new Error(`File ${rel} is ${Math.round(st.size / 1024 / 1024)}MB (max 10MB per file).`);
    }
    totalBytes += st.size;
    if (totalBytes > MAX_TOTAL_BYTES) {
      throw new Error(
        `Total size exceeds 50MB. Add a .undraftignore to skip build artifacts.`
      );
    }
    zip.file(rel, readFileSync(abs));
  }

  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  return { buffer, fileCount: files.length, totalBytes };
}

// Exposed for tests
export const _internal = { matchesPattern, globMatch, walk };
