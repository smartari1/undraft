import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import JSZip from 'jszip';
import { resolvePayload, toFormData, humanBytes } from '../src/lib/payload.js';

describe('humanBytes', () => {
  it('formats nicely', () => {
    expect(humanBytes(500)).toBe('500 B');
    expect(humanBytes(2048)).toBe('2.0 KB');
    expect(humanBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});

describe('resolvePayload', () => {
  let dir: string;
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'undraft-cli-payload-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  it('detects HTML file', async () => {
    const p = join(dir, 'page.html');
    writeFileSync(p, '<h1>hi</h1>');
    const payload = await resolvePayload(p);
    expect(payload.kind).toBe('file');
    expect(payload.field).toBe('file');
    expect(payload.filename).toBe('page.html');
  });

  it('detects a .zip by extension', async () => {
    const zipPath = join(dir, 'thing.zip');
    const zip = new JSZip();
    zip.file('index.html', 'x');
    const buffer = await zip.generateAsync({ type: 'nodebuffer' });
    writeFileSync(zipPath, buffer);
    const payload = await resolvePayload(zipPath);
    expect(payload.kind).toBe('zip');
  });

  it('detects a zip by magic bytes even with another extension', async () => {
    const p = join(dir, 'bundle.bin');
    const zip = new JSZip();
    zip.file('index.html', 'x');
    const buffer = await zip.generateAsync({ type: 'nodebuffer' });
    writeFileSync(p, buffer);
    const payload = await resolvePayload(p);
    expect(payload.kind).toBe('zip');
  });

  it('archives a directory', async () => {
    const sub = join(dir, 'site');
    mkdirSync(sub);
    writeFileSync(join(sub, 'index.html'), '<h1>x</h1>');
    writeFileSync(join(sub, 'app.js'), 'console.log(1)');
    const payload = await resolvePayload(sub);
    expect(payload.kind).toBe('zip');
    expect(payload.fileCount).toBe(2);
  });
});

describe('toFormData', () => {
  it('builds an html field for stdin payloads', () => {
    const form = toFormData(
      { kind: 'html', field: 'html', data: '<h1>x</h1>', reportLabel: 'stdin' },
      { name: 'Demo' }
    );
    expect(form.get('html')).toBe('<h1>x</h1>');
    expect(form.get('name')).toBe('Demo');
    expect(form.get('file')).toBeNull();
  });

  it('builds a file field for buffers', () => {
    const form = toFormData(
      { kind: 'file', field: 'file', data: Buffer.from('<h1>x</h1>'), filename: 'x.html', reportLabel: 'x' },
      {}
    );
    const file = form.get('file');
    expect(file).toBeInstanceOf(Blob);
    expect(form.get('html')).toBeNull();
  });

  it('drops empty extras', () => {
    const form = toFormData(
      { kind: 'html', field: 'html', data: 'x', reportLabel: 's' },
      { name: '', slug: undefined, title: 'keep' }
    );
    expect(form.get('name')).toBeNull();
    expect(form.get('slug')).toBeNull();
    expect(form.get('title')).toBe('keep');
  });
});
