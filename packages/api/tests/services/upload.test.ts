import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import JSZip from 'jszip';
import { UploadService } from '../../src/services/upload.js';
import { LocalStorage } from '../../src/storage/local.js';

function createZip(files: Record<string, string>): Promise<Buffer> {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) {
    zip.file(path, content);
  }
  return zip.generateAsync({ type: 'nodebuffer' });
}

describe('UploadService', () => {
  let storage: LocalStorage;
  let service: UploadService;
  let testDir: string;

  beforeEach(() => {
    testDir = join(tmpdir(), `undraft-upload-test-${Date.now()}`);
    storage = new LocalStorage(testDir);
    service = new UploadService(storage);
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  it('extracts ZIP and creates version with file manifest', async () => {
    const zipBuffer = await createZip({
      'index.html': '<html><body>Hello</body></html>',
      'style.css': 'body { color: red; }',
      'app.js': 'console.log("hello");',
    });

    const result = await service.processZip(zipBuffer);

    expect(result.entryPoint).toBe('index.html');
    expect(result.files).toHaveLength(3);
    expect(result.files.map(f => f.path).sort()).toEqual(['app.js', 'index.html', 'style.css']);
    expect(result.totalSize).toBeGreaterThan(0);
  });

  it('generates auto-index for ZIP without index.html', async () => {
    const zipBuffer = await createZip({
      'readme.txt': 'No index.html here',
    });

    const result = await service.processZip(zipBuffer);
    expect(result.entryPoint).toBe('index.html');
    // Original file + generated index.html
    expect(result.files.map(f => f.path).sort()).toEqual(['index.html', 'readme.txt']);
    const indexFile = result.files.find(f => f.path === 'index.html');
    expect(indexFile).toBeDefined();
    expect(indexFile!.mimeType).toBe('text/html');
  });

  it('rejects ZIP with .env file', async () => {
    const zipBuffer = await createZip({
      'index.html': '<html></html>',
      '.env': 'SECRET=bad',
    });

    await expect(service.processZip(zipBuffer)).rejects.toThrow('Blocked path');
  });

  it('rejects files with dangerous extensions', async () => {
    const zipBuffer = await createZip({
      'index.html': '<html></html>',
      'malware.exe': 'bad stuff',
    });

    await expect(service.processZip(zipBuffer)).rejects.toThrow('Disallowed file extension');
  });

  it('allows non-standard web files', async () => {
    const zipBuffer = await createZip({
      'index.html': '<html><body><video src="clip.mp4"></video></body></html>',
      'clip.mp4': 'fake video data',
      'game.wasm': 'fake wasm',
      'data.bin': 'binary data',
    });

    const result = await service.processZip(zipBuffer);
    expect(result.files).toHaveLength(4);
    expect(result.files.map(f => f.path).sort()).toEqual(['clip.mp4', 'data.bin', 'game.wasm', 'index.html']);
  });

  it('silently skips macOS metadata files', async () => {
    const zipBuffer = await createZip({
      'index.html': '<html></html>',
      'style.css': 'body {}',
      '__MACOSX/._index.html': 'metadata',
      '.DS_Store': 'metadata',
    });

    const result = await service.processZip(zipBuffer);
    expect(result.files).toHaveLength(2);
    expect(result.files.map(f => f.path).sort()).toEqual(['index.html', 'style.css']);
  });

  it('deduplicates files with same content hash', async () => {
    const sameContent = 'body { margin: 0; }';
    const zipBuffer = await createZip({
      'index.html': '<html></html>',
      'style.css': sameContent,
      'copy.css': sameContent,
    });

    const result = await service.processZip(zipBuffer);

    // Both files should have the same content hash
    const cssFiles = result.files.filter(f => f.path.endsWith('.css'));
    expect(cssFiles[0].contentHash).toBe(cssFiles[1].contentHash);
  });

  it('handles nested directory structures', async () => {
    const zipBuffer = await createZip({
      'index.html': '<html></html>',
      'assets/css/main.css': 'body {}',
      'assets/js/app.js': 'const x = 1;',
      'assets/images/logo.svg': '<svg></svg>',
    });

    const result = await service.processZip(zipBuffer);

    expect(result.files).toHaveLength(4);
    expect(result.files.map(f => f.path)).toContain('assets/css/main.css');
  });

  it('finds index.html in subdirectory (dist/, build/)', async () => {
    const zipBuffer = await createZip({
      'dist/index.html': '<html></html>',
      'dist/assets/main.js': 'const x = 1;',
    });

    const result = await service.processZip(zipBuffer);

    expect(result.entryPoint).toBe('dist/index.html');
  });

  it('assigns correct mime types', async () => {
    const zipBuffer = await createZip({
      'index.html': '<html></html>',
      'style.css': 'body {}',
      'app.js': 'x = 1',
      'data.json': '{}',
      'icon.svg': '<svg></svg>',
    });

    const result = await service.processZip(zipBuffer);

    const byPath = Object.fromEntries(result.files.map(f => [f.path, f.mimeType]));
    expect(byPath['index.html']).toBe('text/html');
    expect(byPath['style.css']).toBe('text/css');
    expect(byPath['app.js']).toMatch(/javascript/);
    expect(byPath['data.json']).toBe('application/json');
    expect(byPath['icon.svg']).toBe('image/svg+xml');
  });
});

describe('UploadService.processSingleFile', () => {
  let storage: LocalStorage;
  let service: UploadService;
  let testDir: string;

  beforeEach(() => {
    testDir = join(tmpdir(), `undraft-single-test-${Date.now()}`);
    storage = new LocalStorage(testDir);
    service = new UploadService(storage);
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  it('processes a single HTML file directly (no wrapper)', async () => {
    const content = Buffer.from('<html><body><h1>Hello</h1></body></html>');
    const result = await service.processSingleFile('page.html', content);

    expect(result.entryPoint).toBe('index.html');
    expect(result.files).toHaveLength(1);
    expect(result.files[0].path).toBe('index.html');
    expect(result.files[0].mimeType).toBe('text/html');
  });

  it('wraps an image file in an HTML viewer', async () => {
    const content = Buffer.from('fake-png-data');
    const result = await service.processSingleFile('photo.png', content);

    expect(result.entryPoint).toBe('index.html');
    expect(result.files).toHaveLength(2);
    const paths = result.files.map(f => f.path).sort();
    expect(paths).toEqual(['index.html', 'photo.png']);
  });

  it('wraps a code file with content in viewer', async () => {
    const content = Buffer.from('console.log("hello");');
    const result = await service.processSingleFile('app.js', content);

    expect(result.entryPoint).toBe('index.html');
    expect(result.files).toHaveLength(2);
    const paths = result.files.map(f => f.path).sort();
    expect(paths).toEqual(['app.js', 'index.html']);
  });

  it('wraps a PDF file in an HTML viewer', async () => {
    const content = Buffer.from('fake-pdf-data');
    const result = await service.processSingleFile('doc.pdf', content);

    expect(result.entryPoint).toBe('index.html');
    expect(result.files).toHaveLength(2);
  });

  it('rejects files with blocked extensions', async () => {
    const content = Buffer.from('bad');
    await expect(service.processSingleFile('malware.exe', content))
      .rejects.toThrow('Disallowed file extension');
  });

  it('rejects files exceeding size limit', async () => {
    const big = Buffer.alloc(11 * 1024 * 1024); // 11MB
    await expect(service.processSingleFile('big.png', big))
      .rejects.toThrow('exceeds max size');
  });

  it('rejects blocked file patterns (.env)', async () => {
    const content = Buffer.from('SECRET=bad');
    await expect(service.processSingleFile('.env', content))
      .rejects.toThrow('Blocked path');
  });

  it('stores original file in content-addressable storage', async () => {
    const content = Buffer.from('console.log("test");');
    const result = await service.processSingleFile('app.js', content);

    const originalFile = result.files.find(f => f.path === 'app.js');
    expect(originalFile).toBeDefined();
    const exists = await storage.exists(originalFile!.contentHash);
    expect(exists).toBe(true);
  });

  it('deduplicates identical content across calls', async () => {
    const content = Buffer.from('same content');
    await service.processSingleFile('file1.txt', content);
    const result2 = await service.processSingleFile('file2.txt', content);

    const original = result2.files.find(f => f.path === 'file2.txt');
    expect(original).toBeDefined();
  });

  it('renames HTML file to index.html', async () => {
    const content = Buffer.from('<html><body>Page</body></html>');
    const result = await service.processSingleFile('my-page.html', content);

    expect(result.files).toHaveLength(1);
    expect(result.files[0].path).toBe('index.html');
  });
});
