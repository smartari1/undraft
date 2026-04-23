import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { UploadService } from '../../src/services/upload.js';
import { LocalStorage } from '../../src/storage/local.js';
import { computeSummary, computeHeatmap } from '../../src/services/analytics.js';
import { computeManifestDiff, type VersionManifest } from '../../src/services/diff.js';
import { injectSDK, assignElementIds } from '../../src/services/inject.js';
import { validateFileEntry, findEntryPoint } from '../../src/lib/validate.js';
import { generateSlug } from '../../src/lib/slug.js';
import { sha256 } from '../../src/lib/hash.js';
import { tmpdir } from 'os';
import { join } from 'path';
import { mkdtemp, rm } from 'fs/promises';

const SAMPLE_HTML = `<!DOCTYPE html>
<html lang="en">
<head><title>Test SPA</title><link rel="stylesheet" href="style.css"></head>
<body>
  <div id="app">
    <h1>Hello World</h1>
    <button id="btn">Click me</button>
  </div>
  <script src="app.js"></script>
</body>
</html>`;

const SAMPLE_CSS = `body { font-family: sans-serif; } h1 { color: #333; }`;
const SAMPLE_JS = `document.getElementById('btn').addEventListener('click', () => alert('hi'));`;

async function createTestZip(files: Record<string, string>): Promise<Buffer> {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) {
    zip.file(path, content);
  }
  return Buffer.from(await zip.generateAsync({ type: 'arraybuffer' }));
}

describe('Full Integration Flow', () => {
  let tmpDir: string;
  let storage: LocalStorage;
  let uploadService: UploadService;

  // Setup per-suite temp storage
  it('sets up storage', async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'undraft-integ-'));
    storage = new LocalStorage(tmpDir);
    uploadService = new UploadService(storage);
  });

  // Step 1: Create and process a ZIP upload
  let v1Files: any[];
  let v1EntryPoint: string;

  it('processes ZIP upload (v1)', async () => {
    const zipBuffer = await createTestZip({
      'index.html': SAMPLE_HTML,
      'style.css': SAMPLE_CSS,
      'app.js': SAMPLE_JS,
    });

    const result = await uploadService.processZip(zipBuffer);

    expect(result.files).toHaveLength(3);
    expect(result.entryPoint).toBe('index.html');

    v1Files = result.files;
    v1EntryPoint = result.entryPoint;

    // Verify all files stored
    for (const file of result.files) {
      const exists = await storage.exists(file.contentHash);
      expect(exists).toBe(true);
    }
  });

  // Step 2: Verify SDK injection on HTML
  it('injects SDK into HTML', async () => {
    const htmlFile = v1Files.find((f: any) => f.path === 'index.html');
    const blob = await storage.get(htmlFile.contentHash);
    expect(blob).not.toBeNull();

    let html = blob!.data.toString('utf-8');

    // Assign element IDs
    html = assignElementIds(html);
    expect(html).toContain('data-f-id=');

    // Inject SDK
    html = injectSDK(html, {
      projectId: 'proj-123',
      projectSlug: 'test-spa',
      projectName: 'Test SPA',
      versionNumber: 1,
      versionId: 'ver-1',
      overlayUrl: '/overlay.js',
      apiUrl: '/api',
      isOwner: false,
      userId: null,
      userName: null,
      userAvatar: null,
      visibility: 'public',
    });

    expect(html).toContain('__UNDRAFT__');
    expect(html).toContain('overlay.js');
    expect(html).toContain('proj-123');
  });

  // Step 3: Upload version 2 (modified)
  let v2Files: any[];

  it('processes ZIP upload (v2 - modified)', async () => {
    const modifiedHtml = SAMPLE_HTML.replace('Hello World', 'Hello Undraft');
    const newJs = `console.log('v2'); ${SAMPLE_JS}`;

    const zipBuffer = await createTestZip({
      'index.html': modifiedHtml,
      'style.css': SAMPLE_CSS, // unchanged
      'app.js': newJs,
    });

    const result = await uploadService.processZip(zipBuffer);
    expect(result.files).toHaveLength(3);
    v2Files = result.files;
  });

  // Step 4: Diff between v1 and v2
  it('computes diff between v1 and v2', () => {
    const v1Manifest: VersionManifest[] = v1Files.map((f: any) => ({
      path: f.path,
      contentHash: f.contentHash,
    }));
    const v2Manifest: VersionManifest[] = v2Files.map((f: any) => ({
      path: f.path,
      contentHash: f.contentHash,
    }));

    const diffs = computeManifestDiff(v1Manifest, v2Manifest);

    // style.css should be unchanged (same hash)
    const cssUnchanged = diffs.find((d) => d.path === 'style.css');
    expect(cssUnchanged?.status).toBe('unchanged');

    // index.html and app.js should be modified
    const htmlModified = diffs.find((d) => d.path === 'index.html');
    expect(htmlModified?.status).toBe('modified');

    const jsModified = diffs.find((d) => d.path === 'app.js');
    expect(jsModified?.status).toBe('modified');
  });

  // Step 5: Content-addressable dedup
  it('deduplicates unchanged files', () => {
    const v1Css = v1Files.find((f: any) => f.path === 'style.css');
    const v2Css = v2Files.find((f: any) => f.path === 'style.css');

    // Same content => same hash => stored only once
    expect(v1Css.contentHash).toBe(v2Css.contentHash);
  });

  // Step 6: Analytics aggregation
  it('computes analytics summary from sessions and events', () => {
    const sessions = [
      { visitorId: 'v1', viewerName: 'Alice', startedAt: '2026-02-09T10:00:00Z', durationMs: 120000, maxScrollDepth: 0.8, interactionCount: 5 },
      { visitorId: 'v2', viewerName: null, startedAt: '2026-02-09T11:00:00Z', durationMs: 60000, maxScrollDepth: 0.4, interactionCount: 2 },
      { visitorId: 'v1', viewerName: 'Alice', startedAt: '2026-02-08T10:00:00Z', durationMs: 180000, maxScrollDepth: 1.0, interactionCount: 8 },
    ];

    const events = [
      { type: 'click', targetSelector: '[data-f-id="btn-1"]', coordinates: { x: 100, y: 200 } },
      { type: 'click', targetSelector: '[data-f-id="btn-1"]', coordinates: { x: 105, y: 205 } },
      { type: 'click', targetSelector: '[data-f-id="link-1"]', coordinates: { x: 300, y: 400 } },
      { type: 'heartbeat', targetSelector: null, coordinates: null },
    ];

    const summary = computeSummary(sessions, events);

    expect(summary.totalViews).toBe(3);
    expect(summary.uniqueVisitors).toBe(2);
    expect(summary.avgDurationMs).toBe(120000);
    expect(summary.totalInteractions).toBe(3);
    expect(summary.viewsByDay).toHaveLength(2);
    expect(summary.topViewers[0].name).toBe('Alice');
    expect(summary.topElements[0].selector).toBe('[data-f-id="btn-1"]');

    const heatmap = computeHeatmap(events);
    expect(heatmap).toHaveLength(2);
    expect(heatmap.find((p) => p.selector === '[data-f-id="btn-1"]')?.count).toBe(2);
  });

  // Step 7: Slug generation
  it('generates valid slugs', () => {
    const slug = generateSlug('My Cool Project!');
    expect(slug).toMatch(/^my-cool-project$/);
  });

  // Step 8: Content hashing
  it('produces consistent SHA-256 hashes', () => {
    const data = Buffer.from('hello world');
    const hash1 = sha256(data);
    const hash2 = sha256(data);
    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64); // hex SHA-256
  });

  // Step 9: File validation
  it('validates common web file types', () => {
    expect(validateFileEntry('index.html', 100).valid).toBe(true);
    expect(validateFileEntry('style.css', 100).valid).toBe(true);
    expect(validateFileEntry('app.js', 100).valid).toBe(true);
    expect(validateFileEntry('logo.png', 100).valid).toBe(true);
  });

  it('allows non-standard file types (blocklist approach)', () => {
    expect(validateFileEntry('video.mp4', 100).valid).toBe(true);
    expect(validateFileEntry('game.wasm', 100).valid).toBe(true);
    expect(validateFileEntry('model.glb', 100).valid).toBe(true);
    expect(validateFileEntry('data.csv', 100).valid).toBe(true);
  });

  it('rejects dangerous files', () => {
    const envResult = validateFileEntry('.env', 100);
    expect(envResult.valid).toBe(false);

    const exeResult = validateFileEntry('malware.exe', 100);
    expect(exeResult.valid).toBe(false);

    const shResult = validateFileEntry('script.sh', 100);
    expect(shResult.valid).toBe(false);
  });

  // Step 10: Entry point detection
  it('finds entry point in file list', () => {
    const files = ['style.css', 'index.html', 'app.js'];
    const entry = findEntryPoint(files);
    expect(entry).toBe('index.html');
  });

  it('finds entry point in build directory', () => {
    const files = ['dist/index.html', 'dist/assets/main.js'];
    const entry = findEntryPoint(files);
    expect(entry).toBe('dist/index.html');
  });

  // Cleanup
  it('cleans up temp storage', async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });
});
