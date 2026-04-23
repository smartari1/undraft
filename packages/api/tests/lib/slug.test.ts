import { describe, it, expect } from 'vitest';
import { generateSlug, appendRandomSuffix } from '../../src/lib/slug.js';

describe('Slug Generation', () => {
  it('converts name to lowercase kebab-case', () => {
    expect(generateSlug('My Cool Project')).toBe('my-cool-project');
  });

  it('removes special characters', () => {
    expect(generateSlug('Hello! @World #2024')).toBe('hello-world-2024');
  });

  it('trims leading/trailing hyphens', () => {
    expect(generateSlug('  --hello--  ')).toBe('hello');
  });

  it('truncates long slugs to 60 chars', () => {
    const longName = 'a'.repeat(100);
    expect(generateSlug(longName).length).toBeLessThanOrEqual(60);
  });

  it('appendRandomSuffix adds 6-char hex suffix', () => {
    const slug = appendRandomSuffix('my-project');
    expect(slug).toMatch(/^my-project-[a-f0-9]{6}$/);
  });
});
