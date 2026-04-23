import { readFileSync, statSync } from 'fs';
import { basename } from 'path';
import { archiveDirectory } from './archive.js';

export type ResolvedPayload = {
  kind: 'html' | 'file' | 'zip';
  field: 'html' | 'file';
  filename?: string;
  data: string | Buffer;
  reportLabel: string;
  fileCount?: number;
  totalBytes?: number;
};

const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

function isZipBuffer(buf: Buffer): boolean {
  return buf.length >= 4 && ZIP_MAGIC.equals(buf.subarray(0, 4));
}

/**
 * Read all data from stdin. Returns empty Buffer if stdin is a TTY (interactive).
 */
async function readStdin(): Promise<Buffer | null> {
  if (process.stdin.isTTY) return null;
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Determine what to upload from the caller's args and stdin.
 *
 * Order:
 *  - path "-"            → read stdin as HTML
 *  - no path + piped in  → read stdin as HTML
 *  - path is a .zip      → passthrough
 *  - path is a directory → archive it
 *  - path is a file      → send it (API will wrap non-HTML in viewer)
 */
export async function resolvePayload(pathArg: string | undefined): Promise<ResolvedPayload> {
  if (pathArg === '-' || (!pathArg && !process.stdin.isTTY)) {
    const buf = await readStdin();
    if (!buf || buf.length === 0) {
      throw new Error('No input on stdin.');
    }
    return {
      kind: 'html',
      field: 'html',
      data: buf.toString('utf-8'),
      reportLabel: `stdin (${buf.length} bytes)`,
    };
  }

  if (!pathArg) {
    throw new Error('No input. Pass a file/directory, pipe HTML, or use `-` for stdin.');
  }

  const st = statSync(pathArg);
  if (st.isDirectory()) {
    const archive = await archiveDirectory(pathArg);
    return {
      kind: 'zip',
      field: 'file',
      filename: `${basename(pathArg) || 'project'}.zip`,
      data: archive.buffer,
      reportLabel: `${pathArg} (${archive.fileCount} files, ${humanBytes(archive.totalBytes)})`,
      fileCount: archive.fileCount,
      totalBytes: archive.totalBytes,
    };
  }

  const buf = readFileSync(pathArg);
  if (isZipBuffer(buf) || pathArg.toLowerCase().endsWith('.zip')) {
    return {
      kind: 'zip',
      field: 'file',
      filename: basename(pathArg),
      data: buf,
      reportLabel: `${pathArg} (${humanBytes(buf.length)})`,
    };
  }

  return {
    kind: 'file',
    field: 'file',
    filename: basename(pathArg),
    data: buf,
    reportLabel: `${pathArg} (${humanBytes(buf.length)})`,
  };
}

export function toFormData(payload: ResolvedPayload, extras: Record<string, string | undefined>): FormData {
  const form = new FormData();
  if (payload.field === 'html') {
    form.append('html', payload.data as string);
  } else {
    const buf = payload.data as Buffer;
    // Copy into a fresh ArrayBuffer — Buffer's underlying type may be SharedArrayBuffer,
    // which Blob doesn't accept.
    const ab = new ArrayBuffer(buf.byteLength);
    new Uint8Array(ab).set(buf);
    const blob = new Blob([ab], {
      type: payload.kind === 'zip' ? 'application/zip' : 'application/octet-stream',
    });
    form.append('file', blob, payload.filename || 'upload');
  }
  for (const [k, v] of Object.entries(extras)) {
    if (v !== undefined && v !== '') form.append(k, v);
  }
  return form;
}

export function humanBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
