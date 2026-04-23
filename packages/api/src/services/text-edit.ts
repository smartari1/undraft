import { assignElementIds } from './inject.js';

/**
 * Escapes HTML entities to prevent XSS when inserting user-provided text.
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Strips all data-f-id attributes from HTML.
 */
function stripFIds(html: string): string {
  return html.replace(/\s*data-f-id="[^"]*"/g, '');
}

/**
 * Applies a text edit to raw HTML by:
 * 1. Running assignElementIds to annotate elements with data-f-id
 * 2. Finding the element with the given fId
 * 3. Replacing its inner text content
 * 4. Stripping all data-f-id attributes (clean output)
 *
 * Returns the modified clean HTML, or throws if the element is not found.
 */
export function applyTextEdit(rawHtml: string, fId: string, newText: string): string {
  // Annotate with IDs (deterministic — same raw HTML always produces same IDs)
  const annotated = assignElementIds(rawHtml);

  // Build regex to find the element with the target data-f-id
  // Matches: <tag data-f-id="fId" ...>inner content</tag>
  // Uses a non-greedy match for inner content and captures the tag name for the closing tag
  const escapedFId = fId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(
    `(<(\\w+)\\s[^>]*?data-f-id="${escapedFId}"[^>]*>)([\\s\\S]*?)(</\\2>)`,
    'i',
  );

  const match = annotated.match(regex);
  if (!match) {
    throw new Error(`Element with data-f-id="${fId}" not found`);
  }

  const [, openTag, , , closeTag] = match;
  const safeText = escapeHtml(newText);

  // Replace the inner content with the new text
  // Use function replacement to avoid $1/$2 interpretation in replacement string
  const modified = annotated.replace(regex, () => `${openTag}${safeText}${closeTag}`);

  // Strip all data-f-id attributes to produce clean HTML
  return stripFIds(modified);
}
