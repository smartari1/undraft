import { describe, it, expect } from 'vitest';
import { applyTextEdit } from '../../src/services/text-edit.js';

describe('applyTextEdit', () => {
  it('replaces text content of a targeted element', () => {
    const html = '<html><body><h1>Hello World</h1><p>Some text</p></body></html>';
    // assignElementIds will assign f-0 to h1, f-1 to p (h1 comes first in significant tags)
    const result = applyTextEdit(html, 'f-0', 'New Title');

    expect(result).toContain('New Title');
    expect(result).not.toContain('Hello World');
    expect(result).toContain('Some text'); // other elements unchanged
  });

  it('escapes HTML entities in new text to prevent XSS', () => {
    const html = '<html><body><p>Old text</p></body></html>';
    const result = applyTextEdit(html, 'f-0', '<script>alert("xss")</script>');

    expect(result).not.toContain('<script>');
    expect(result).toContain('&lt;script&gt;');
    expect(result).toContain('&lt;/script&gt;');
  });

  it('strips all data-f-id attributes from output', () => {
    const html = '<html><body><h1>Title</h1><p>Paragraph</p></body></html>';
    const result = applyTextEdit(html, 'f-0', 'New Title');

    expect(result).not.toContain('data-f-id');
  });

  it('throws when element with given fId is not found', () => {
    const html = '<html><body><p>Text</p></body></html>';

    expect(() => applyTextEdit(html, 'f-999', 'New')).toThrow(
      'Element with data-f-id="f-999" not found',
    );
  });

  it('handles elements with attributes', () => {
    const html = '<html><body><a href="/link" class="btn">Click me</a></body></html>';
    // a tag gets an fId
    const result = applyTextEdit(html, 'f-0', 'New Link Text');

    expect(result).toContain('New Link Text');
    expect(result).toContain('href="/link"');
    expect(result).toContain('class="btn"');
    expect(result).not.toContain('Click me');
  });

  it('handles special characters in replacement text', () => {
    const html = '<html><body><p>Original</p></body></html>';
    const result = applyTextEdit(html, 'f-0', 'Price: $50 & "free" < $100');

    expect(result).toContain('Price: $50 &amp; &quot;free&quot; &lt; $100');
  });

  it('preserves other elements in the document', () => {
    const html = `<!DOCTYPE html>
<html>
<head><title>Test</title></head>
<body>
  <h1>Title</h1>
  <p>First paragraph</p>
  <p>Second paragraph</p>
</body>
</html>`;

    // h1 gets f-0, p gets f-1 and f-2
    const result = applyTextEdit(html, 'f-1', 'Updated first');

    expect(result).toContain('Title');
    expect(result).toContain('Updated first');
    expect(result).toContain('Second paragraph');
  });

  it('is deterministic — same HTML always produces same fIds', () => {
    const html = '<html><body><h1>Title</h1><p>Body</p></body></html>';

    // Both calls should target the same element
    const result1 = applyTextEdit(html, 'f-0', 'A');
    const result2 = applyTextEdit(html, 'f-0', 'B');

    expect(result1).toContain('>A</h1>');
    expect(result2).toContain('>B</h1>');
  });
});
