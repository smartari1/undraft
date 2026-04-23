import { describe, it, expect } from 'vitest';
import { generateViewerHtml, classifyFile, getLanguageClass, generateAutoIndex } from '../../src/services/viewer.js';

describe('classifyFile', () => {
  it('classifies HTML files', () => {
    expect(classifyFile('page.html')).toBe('html');
    expect(classifyFile('page.htm')).toBe('html');
  });

  it('classifies image files', () => {
    expect(classifyFile('photo.png')).toBe('image');
    expect(classifyFile('logo.svg')).toBe('image');
    expect(classifyFile('pic.jpg')).toBe('image');
    expect(classifyFile('pic.jpeg')).toBe('image');
    expect(classifyFile('anim.gif')).toBe('image');
    expect(classifyFile('modern.webp')).toBe('image');
  });

  it('classifies PDF files', () => {
    expect(classifyFile('doc.pdf')).toBe('pdf');
  });

  it('classifies React/JSX files', () => {
    expect(classifyFile('app.tsx')).toBe('react');
    expect(classifyFile('component.jsx')).toBe('react');
    expect(classifyFile('Page.TSX')).toBe('react');
  });

  it('classifies markdown files', () => {
    expect(classifyFile('readme.md')).toBe('markdown');
    expect(classifyFile('docs.markdown')).toBe('markdown');
    expect(classifyFile('NOTES.MD')).toBe('markdown');
  });

  it('classifies CSV/TSV files', () => {
    expect(classifyFile('data.csv')).toBe('csv');
    expect(classifyFile('report.tsv')).toBe('csv');
    expect(classifyFile('EXPORT.CSV')).toBe('csv');
  });

  it('classifies font files', () => {
    expect(classifyFile('font.ttf')).toBe('font');
    expect(classifyFile('font.otf')).toBe('font');
    expect(classifyFile('font.woff')).toBe('font');
    expect(classifyFile('font.woff2')).toBe('font');
  });

  it('classifies code/text files', () => {
    expect(classifyFile('app.js')).toBe('code');
    expect(classifyFile('main.py')).toBe('code');
    expect(classifyFile('style.css')).toBe('code');
    expect(classifyFile('data.json')).toBe('code');
    expect(classifyFile('notes.txt')).toBe('code');
    expect(classifyFile('config.yaml')).toBe('code');
    expect(classifyFile('Makefile')).toBe('code');
  });

  it('classifies video files', () => {
    expect(classifyFile('clip.mp4')).toBe('video');
    expect(classifyFile('demo.webm')).toBe('video');
  });

  it('classifies audio files', () => {
    expect(classifyFile('song.mp3')).toBe('audio');
    expect(classifyFile('sound.wav')).toBe('audio');
  });

  it('classifies unknown files as binary', () => {
    expect(classifyFile('data.bin')).toBe('binary');
    expect(classifyFile('model.glb')).toBe('binary');
  });
});

describe('getLanguageClass', () => {
  it('maps TypeScript extensions', () => {
    expect(getLanguageClass('app.ts')).toBe('typescript');
    expect(getLanguageClass('app.tsx')).toBe('typescript');
  });

  it('maps JavaScript extensions', () => {
    expect(getLanguageClass('app.js')).toBe('javascript');
    expect(getLanguageClass('app.mjs')).toBe('javascript');
    expect(getLanguageClass('app.jsx')).toBe('javascript');
  });

  it('maps Python', () => {
    expect(getLanguageClass('main.py')).toBe('python');
  });

  it('maps CSS', () => {
    expect(getLanguageClass('style.css')).toBe('css');
  });

  it('maps JSON', () => {
    expect(getLanguageClass('data.json')).toBe('json');
  });

  it('returns plaintext for unknown extensions', () => {
    expect(getLanguageClass('file.xyz')).toBe('plaintext');
    expect(getLanguageClass('notes.txt')).toBe('plaintext');
  });
});

describe('generateAutoIndex', () => {
  it('generates HTML with file links', () => {
    const html = generateAutoIndex(['style.css', 'img/photo.png', 'img/logo.svg']);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('style.css');
    expect(html).toContain('img/photo.png');
    expect(html).toContain('img/logo.svg');
    expect(html).toContain('3 files');
  });

  it('groups files by directory', () => {
    const html = generateAutoIndex(['readme.md', 'src/app.ts', 'src/utils.ts']);
    expect(html).toContain('src/');
    expect(html).toContain('app.ts');
    expect(html).toContain('utils.ts');
  });

  it('handles single file', () => {
    const html = generateAutoIndex(['photo.png']);
    expect(html).toContain('1 file');
    expect(html).toContain('photo.png');
  });
});

describe('generateViewerHtml', () => {
  it('generates image viewer with img tag', () => {
    const html = generateViewerHtml('photo.png', 'image');
    expect(html).toContain('<img');
    expect(html).toContain('photo.png');
    expect(html).toContain('</body>');
    expect(html).toContain('<!DOCTYPE html>');
  });

  it('generates PDF viewer with embed tag', () => {
    const html = generateViewerHtml('doc.pdf', 'pdf');
    expect(html).toContain('<embed');
    expect(html).toContain('doc.pdf');
    expect(html).toContain('application/pdf');
  });

  it('generates code viewer with Prism.js syntax highlighting', () => {
    const html = generateViewerHtml('app.ts', 'code', 'const x = 1;');
    expect(html).toContain('prism');
    expect(html).toContain('language-typescript');
    expect(html).toContain('const x = 1;');
  });

  it('HTML-escapes code content to prevent XSS', () => {
    const html = generateViewerHtml('test.html', 'code', '<script>alert("xss")</script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>alert');
  });

  it('generates video viewer with video tag', () => {
    const html = generateViewerHtml('clip.mp4', 'video');
    expect(html).toContain('<video');
    expect(html).toContain('controls');
    expect(html).toContain('clip.mp4');
  });

  it('generates audio viewer with audio tag', () => {
    const html = generateViewerHtml('song.mp3', 'audio');
    expect(html).toContain('<audio');
    expect(html).toContain('controls');
    expect(html).toContain('song.mp3');
  });

  it('generates binary download page for unknown types', () => {
    const html = generateViewerHtml('data.bin', 'binary');
    expect(html).toContain('data.bin');
    expect(html).toContain('download');
  });

  it('truncates code files over 500KB for viewer display', () => {
    const bigContent = 'x'.repeat(600 * 1024); // 600KB
    const html = generateViewerHtml('big.js', 'code', bigContent);
    expect(html).toContain('truncated');
    expect(html).toContain('big.js');
    expect(html.length).toBeLessThan(600 * 1024);
  });

  it('does not truncate code files under 500KB', () => {
    const smallContent = 'y'.repeat(100 * 1024); // 100KB
    const html = generateViewerHtml('small.js', 'code', smallContent);
    expect(html).not.toContain('truncated');
  });

  it('generates artifact runner for React files', () => {
    const html = generateViewerHtml('app.tsx', 'react');
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('babel');
    expect(html).toContain('esm.sh');
    expect(html).toContain('tailwindcss');
    expect(html).toContain('app.tsx');
    expect(html).toContain('createRoot');
  });

  it('generates markdown viewer with marked.js', () => {
    const html = generateViewerHtml('readme.md', 'markdown', '# Hello World\n\nSome text');
    expect(html).toContain('marked');
    expect(html).toContain('md-output');
    expect(html).toContain('# Hello World');
    expect(html).toContain('<!DOCTYPE html>');
  });

  it('HTML-escapes markdown content', () => {
    const html = generateViewerHtml('test.md', 'markdown', '<script>alert("xss")</script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>alert');
  });

  it('generates CSV table viewer', () => {
    const html = generateViewerHtml('data.csv', 'csv', 'name,age\nAlice,30\nBob,25');
    expect(html).toContain('<table');
    expect(html).toContain('<thead');
    expect(html).toContain('name');
    expect(html).toContain('age');
    expect(html).toContain('Alice');
    expect(html).toContain('30');
    expect(html).toContain('2 rows');
  });

  it('generates TSV table viewer', () => {
    const html = generateViewerHtml('data.tsv', 'csv', 'a\tb\n1\t2');
    expect(html).toContain('<table');
    expect(html).toContain('<th>a</th>');
    expect(html).toContain('<th>b</th>');
    expect(html).toContain('<td>1</td>');
  });

  it('handles empty CSV', () => {
    const html = generateViewerHtml('empty.csv', 'csv', '');
    expect(html).toContain('Empty file');
  });

  it('generates font preview viewer', () => {
    const html = generateViewerHtml('font.woff2', 'font');
    expect(html).toContain('@font-face');
    expect(html).toContain('font.woff2');
    expect(html).toContain('quick brown fox');
    expect(html).toContain('72px');
    expect(html).toContain('16px');
  });
});
