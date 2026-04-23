import { describe, it, expect } from 'vitest';
import { type CommentAnchor } from '../../src/comments/anchor.js';

describe('Comment Anchor', () => {
  it('CommentAnchor type has required fields', () => {
    const anchor: CommentAnchor = {
      fId: 'f-0',
      selector: 'h1:nth-of-type(1)',
      textSnippet: 'Hello World',
      viewportCoords: { x: 0, y: 0, width: 100, height: 50 },
    };

    expect(anchor.fId).toBe('f-0');
    expect(anchor.selector).toContain('h1');
    expect(anchor.viewportCoords.width).toBe(100);
  });

  it('allows null fId for elements without data-f-id', () => {
    const anchor: CommentAnchor = {
      fId: null,
      selector: 'div > p',
      textSnippet: 'some text',
      viewportCoords: { x: 10, y: 20, width: 200, height: 30 },
    };

    expect(anchor.fId).toBeNull();
    expect(anchor.selector).toBe('div > p');
  });
});
