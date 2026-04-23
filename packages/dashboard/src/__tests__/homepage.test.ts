import { describe, it, expect } from 'vitest';

// Test the deriveProjectName logic that's inside useUploadFlow
function deriveProjectName(filename: string): string {
  return filename
    .replace(/\.[^.]+$/, '')  // Remove any file extension
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim() || 'My Project';
}

describe('Homepage: deriveProjectName', () => {
  it('strips .zip extension and title-cases', () => {
    expect(deriveProjectName('landing-page.zip')).toBe('Landing Page');
  });

  it('handles underscores', () => {
    expect(deriveProjectName('my_cool_site.zip')).toBe('My Cool Site');
  });

  it('handles mixed separators', () => {
    expect(deriveProjectName('portfolio-v2_final.zip')).toBe('Portfolio V2 Final');
  });

  it('handles simple filename', () => {
    expect(deriveProjectName('dashboard.zip')).toBe('Dashboard');
  });

  it('returns default for empty after strip', () => {
    expect(deriveProjectName('.zip')).toBe('My Project');
  });

  it('is case-insensitive for .ZIP extension', () => {
    expect(deriveProjectName('MyApp.ZIP')).toBe('MyApp');
  });

  it('strips non-zip extensions (png, js, html)', () => {
    expect(deriveProjectName('screenshot.png')).toBe('Screenshot');
    expect(deriveProjectName('app.js')).toBe('App');
    expect(deriveProjectName('my-page.html')).toBe('My Page');
  });

  it('strips pdf extension', () => {
    expect(deriveProjectName('design-doc.pdf')).toBe('Design Doc');
  });
});

describe('Homepage: formatFileSize', () => {
  function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  it('formats bytes', () => {
    expect(formatFileSize(500)).toBe('500 B');
  });

  it('formats kilobytes', () => {
    expect(formatFileSize(5120)).toBe('5.0 KB');
  });

  it('formats megabytes', () => {
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2.0 MB');
  });

  it('formats fractional megabytes', () => {
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2.5 MB');
  });
});
