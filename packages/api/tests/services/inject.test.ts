import { describe, it, expect } from 'vitest';
import { injectSDK, assignElementIds, injectBaseHref, rewriteAbsolutePaths, type InjectConfig } from '../../src/services/inject.js';

const testConfig: InjectConfig = {
  projectId: 'proj-1',
  projectSlug: 'my-project',
  projectName: 'My Project',
  versionNumber: 1,
  versionId: 'ver-1',
  overlayUrl: '/overlay.js',
  apiUrl: '/api',
  isOwner: false,
  canComment: false,
  canUpload: false,
  canDownload: false,
  canEdit: false,
  userId: null,
  userName: null,
  userAvatar: null,
  visibility: 'public',
};

describe('SDK Injection', () => {
  it('injects script before </body>', () => {
    const html = '<html><body><h1>Hello</h1></body></html>';
    const result = injectSDK(html, testConfig);

    expect(result).toContain('__UNDRAFT__');
    expect(result).toContain('/overlay.js');
    expect(result.indexOf('__UNDRAFT__')).toBeLessThan(result.indexOf('</body>'));
  });

  it('injects __UNDRAFT__ config with correct project/version data', () => {
    const html = '<html><body></body></html>';
    const result = injectSDK(html, testConfig);

    expect(result).toContain('"projectId":"proj-1"');
    expect(result).toContain('"projectSlug":"my-project"');
    expect(result).toContain('"versionNumber":1');
  });

  it('handles HTML without </body> tag gracefully', () => {
    const html = '<html><h1>Hello</h1></html>';
    const result = injectSDK(html, testConfig);

    expect(result).toContain('__UNDRAFT__');
    expect(result.indexOf('__UNDRAFT__')).toBeLessThan(result.indexOf('</html>'));
  });

  it('appends injection when no closing tags found', () => {
    const html = '<h1>Hello</h1>';
    const result = injectSDK(html, testConfig);

    expect(result).toContain('__UNDRAFT__');
  });
});

describe('Element ID Assignment', () => {
  it('assigns data-f-id to headings, paragraphs, images, buttons', () => {
    const html = '<h1>Title</h1><p>Text</p><button>Click</button>';
    const result = assignElementIds(html);

    expect(result).toContain('data-f-id=');
    expect((result.match(/data-f-id/g) || []).length).toBe(3);
  });

  it('produces deterministic IDs for same HTML input', () => {
    const html = '<h1>Title</h1><p>Text</p>';
    const result1 = assignElementIds(html);
    const result2 = assignElementIds(html);

    expect(result1).toBe(result2);
  });

  it('does not overwrite existing data-f-id', () => {
    const html = '<h1 data-f-id="existing">Title</h1>';
    const result = assignElementIds(html);

    expect(result).toContain('data-f-id="existing"');
    expect((result.match(/data-f-id/g) || []).length).toBe(1);
  });

  it('handles nested elements', () => {
    const html = '<div><h1>Title</h1><p>Text</p></div>';
    const result = assignElementIds(html);

    expect(result).toContain('data-f-id=');
    // div + h1 + p = 3
    expect((result.match(/data-f-id/g) || []).length).toBe(3);
  });

  it('does not corrupt tags with prefix matches (aside, path, nav)', () => {
    const html = '<aside class="sidebar"><nav><a href="#">Link</a></nav></aside>';
    const result = assignElementIds(html);

    // <aside> must NOT be corrupted by <a> tag matching
    expect(result).toContain('<aside class="sidebar">');
    // <nav> should get data-f-id, and <a> should get data-f-id
    expect(result).toContain('<nav data-f-id=');
    expect(result).toContain('<a data-f-id=');
  });

  it('does not corrupt SVG path elements', () => {
    const html = '<svg><path d="M12 5v14" /><path d="M5 12h14" /></svg>';
    const result = assignElementIds(html);

    // <path> must NOT be corrupted by <p> tag matching
    expect(result).toContain('<path d="M12 5v14" />');
    expect(result).toContain('<path d="M5 12h14" />');
  });

  it('does not corrupt article, area, or other a-prefix tags', () => {
    const html = '<article><p>Content</p></article>';
    const result = assignElementIds(html);

    // <article> should get its own data-f-id (it's in the significant list)
    expect(result).toContain('<article data-f-id=');
    // Should NOT produce <a data-f-id="..."rticle
    expect(result).not.toMatch(/<a data-f-id="[^"]*"rticle/);
  });
});

describe('Base Href Injection', () => {
  it('injects <base> after <head> tag', () => {
    const html = '<html><head><title>Test</title></head><body></body></html>';
    const result = injectBaseHref(html, '/project/my-app/');

    expect(result).toContain('<base href="/project/my-app/">');
    expect(result.indexOf('<base')).toBeGreaterThan(result.indexOf('<head>'));
    expect(result.indexOf('<base')).toBeLessThan(result.indexOf('<title>'));
  });

  it('replaces existing <base> tag', () => {
    const html = '<html><head><base href="/old/"><title>Test</title></head><body></body></html>';
    const result = injectBaseHref(html, '/project/my-app/');

    expect(result).toContain('<base href="/project/my-app/">');
    expect(result).not.toContain('/old/');
    expect((result.match(/<base/g) || []).length).toBe(1);
  });

  it('handles HTML without <head> (prepend fallback)', () => {
    const html = '<h1>No head tag</h1>';
    const result = injectBaseHref(html, '/project/my-app/');

    expect(result).toContain('<base href="/project/my-app/">');
    expect(result.indexOf('<base')).toBe(0);
  });

  it('works with attributes on head tag', () => {
    const html = '<html><head lang="en"><title>Test</title></head><body></body></html>';
    const result = injectBaseHref(html, '/project/my-app/');

    expect(result).toContain('<base href="/project/my-app/">');
    expect(result.indexOf('<base')).toBeGreaterThan(result.indexOf('<head lang="en">'));
  });
});

describe('Absolute Path Rewriting', () => {
  it('rewrites src="/assets/main.js" to relative', () => {
    const html = '<script src="/assets/main.js"></script>';
    const result = rewriteAbsolutePaths(html);

    expect(result).toBe('<script src="assets/main.js"></script>');
  });

  it('rewrites href="/styles.css" to relative', () => {
    const html = '<link href="/styles.css" rel="stylesheet">';
    const result = rewriteAbsolutePaths(html);

    expect(result).toBe('<link href="styles.css" rel="stylesheet">');
  });

  it('does NOT rewrite protocol-relative URLs', () => {
    const html = '<script src="//cdn.example.com/lib.js"></script>';
    const result = rewriteAbsolutePaths(html);

    expect(result).toBe(html);
  });

  it('does NOT rewrite full URLs', () => {
    const html = '<a href="https://example.com">Link</a>';
    const result = rewriteAbsolutePaths(html);

    expect(result).toBe(html);
  });

  it('does NOT rewrite already-relative paths', () => {
    const html = '<script src="assets/main.js"></script>';
    const result = rewriteAbsolutePaths(html);

    expect(result).toBe(html);
  });

  it('handles single and double quotes', () => {
    const html = `<img src='/logo.png'><img src="/icon.svg">`;
    const result = rewriteAbsolutePaths(html);

    expect(result).toBe(`<img src='logo.png'><img src="icon.svg">`);
  });

  it('rewrites action and poster attributes', () => {
    const html = '<form action="/submit"><video poster="/thumb.jpg"></video></form>';
    const result = rewriteAbsolutePaths(html);

    expect(result).toBe('<form action="submit"><video poster="thumb.jpg"></video></form>');
  });
});
