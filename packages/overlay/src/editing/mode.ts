/**
 * Persistent edit mode with PICKING / EDITING sub-states.
 *
 *  - PICKING: hover highlights editable text; click fires onElementSelect.
 *    Clicks on non-editable SPA elements are absorbed so the host page is
 *    effectively non-clickable while the mode is on.
 *  - EDITING: one element is being edited (set via setEditingElement).
 *    Hover highlight is suppressed; clicks inside the editing element and
 *    inside the Undraft overlay pass through; everything else is absorbed.
 *
 * The mode persists until stopEditMode() is called explicitly — selecting an
 * element no longer tears the mode down, so users can edit multiple elements
 * in a row (mirroring comment mode).
 */

let editModeActive = false;
let highlightOverlay: HTMLElement | null = null;
let onElementSelect: ((element: HTMLElement, fId: string) => void) | null = null;
let onEscapeCallback: (() => void) | null = null;
let editingElement: HTMLElement | null = null;

const EDITABLE_TAGS = new Set([
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'SPAN', 'A', 'BUTTON',
  'LI', 'TD', 'TH', 'LABEL', 'FIGCAPTION', 'BLOCKQUOTE', 'CITE',
  'DIV', 'DT', 'DD',
]);

const BLOCK_LEVEL_TAGS = new Set([
  'DIV', 'P', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'NAV', 'MAIN',
  'ASIDE', 'FORM', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR',
  'TD', 'TH', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE',
  'FIGURE', 'HR',
]);

function isEditableElement(el: HTMLElement): boolean {
  if (!el.getAttribute('data-f-id')) return false;
  if (!EDITABLE_TAGS.has(el.tagName)) return false;

  const text = el.textContent?.trim();
  if (!text || text.length === 0) return false;

  // Skip containers that wrap block-level content — we don't want to flatten
  // an entire section into a single editable string on save.
  for (const child of Array.from(el.children)) {
    if (BLOCK_LEVEL_TAGS.has(child.tagName)) return false;
  }

  return true;
}

function findEditableAncestor(el: HTMLElement): HTMLElement | null {
  let current: HTMLElement | null = el;
  let depth = 0;
  while (current && depth < 6) {
    if (isEditableElement(current)) return current;
    current = current.parentElement;
    depth++;
  }
  return null;
}

// Events we capture-phase-block while edit mode is active. Blocking `click`
// alone isn't enough: many controls fire on `mousedown` / `pointerdown` /
// `touchstart` (e.g. drag handles, tap-to-navigate in SPA libraries), and
// `submit` is needed because pressing Enter in a form field skips `click`.
const BLOCKED_EVENTS = [
  'mousedown', 'pointerdown', 'touchstart',
  'mouseup', 'pointerup', 'touchend',
  'dblclick', 'contextmenu', 'submit',
] as const;

export function startEditMode(
  callback: (element: HTMLElement, fId: string) => void,
  onEscape?: () => void,
): void {
  editModeActive = true;
  onElementSelect = callback;
  onEscapeCallback = onEscape || null;
  editingElement = null;
  document.body.style.cursor = 'pointer';

  document.addEventListener('mouseover', handleHover, true);
  document.addEventListener('click', handleClick, true);
  document.addEventListener('keydown', handleEscape, true);
  for (const evt of BLOCKED_EVENTS) {
    document.addEventListener(evt, blockEvent, true);
  }
}

export function stopEditMode(): void {
  editModeActive = false;
  onElementSelect = null;
  onEscapeCallback = null;
  editingElement = null;
  document.body.style.cursor = '';
  removeEditHighlight();

  document.removeEventListener('mouseover', handleHover, true);
  document.removeEventListener('click', handleClick, true);
  document.removeEventListener('keydown', handleEscape, true);
  for (const evt of BLOCKED_EVENTS) {
    document.removeEventListener(evt, blockEvent, true);
  }
}

// Events that must pass through INSIDE the editing element so the browser's
// native contentEditable behavior works: caret placement, drag-select, and
// word-select on double-click.
const PASSTHROUGH_IN_EDITING = new Set([
  'mousedown', 'pointerdown', 'touchstart',
  'mouseup', 'pointerup', 'touchend',
  'dblclick',
]);

function blockEvent(e: Event): void {
  if (!editModeActive) return;
  const target = e.target as HTMLElement | null;
  if (!target) return;
  if (target.closest?.('[data-undraft-root]')) return;

  const insideEditing = !!editingElement && editingElement.contains(target);

  if (insideEditing && PASSTHROUGH_IN_EDITING.has(e.type)) {
    // Don't touch down/up/dblclick — cancelling them would break caret
    // placement, text selection, and word-select inside contentEditable.
    return;
  }

  e.preventDefault();
  e.stopPropagation();
}

/**
 * Mark/clear the currently-editing element. While set, hover highlights are
 * suppressed and clicks inside this element pass through (so the caret can
 * be placed, text selected, etc.); clicks elsewhere on the SPA are absorbed.
 */
export function setEditingElement(el: HTMLElement | null): void {
  editingElement = el;
  if (el) removeEditHighlight();
}

function handleHover(e: MouseEvent): void {
  if (!editModeActive) return;
  const target = e.target as HTMLElement;

  if (target.closest('[data-undraft-root]')) return;
  if (editingElement) {
    removeEditHighlight();
    return;
  }

  const editable = findEditableAncestor(target);
  if (editable) {
    showEditHighlight(editable);
  } else {
    removeEditHighlight();
  }
}

function handleClick(e: MouseEvent): void {
  if (!editModeActive) return;

  const target = e.target as HTMLElement;

  // Let overlay UI handle its own clicks (header buttons, toolbar, etc.)
  if (target.closest('[data-undraft-root]')) return;

  // Always absorb clicks on the SPA — whether PICKING or EDITING, the host
  // page stays non-clickable. Even inside the editing element we kill the
  // click (so form submits, link navigation, and SPA onclick handlers don't
  // fire just because the user clicked to position the caret). Caret
  // placement happens on `mousedown`, which blockEvent lets through.
  e.preventDefault();
  e.stopPropagation();

  // Inside the editing element: caret is already placed by mousedown; nothing
  // more to do on click.
  if (editingElement && editingElement.contains(target)) return;

  // Outside, while another element is being edited: user must Save/Cancel first.
  if (editingElement) return;

  // PICKING: promote click to an edit target if it lands on something editable.
  const editable = findEditableAncestor(target);
  if (!editable) return;

  onElementSelect?.(editable, editable.getAttribute('data-f-id')!);
}

function handleEscape(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return;
  // Let index.ts decide: cancel current edit (EDITING) or exit mode (PICKING).
  onEscapeCallback?.();
}

function showEditHighlight(element: HTMLElement): void {
  removeEditHighlight();
  const rect = element.getBoundingClientRect();

  highlightOverlay = document.createElement('div');
  highlightOverlay.style.cssText = `
    position: fixed;
    top: ${rect.top}px;
    left: ${rect.left}px;
    width: ${rect.width}px;
    height: ${rect.height}px;
    border: 2px dashed #6366f1;
    background: rgba(99, 102, 241, 0.06);
    pointer-events: none;
    z-index: 99997;
    border-radius: 4px;
    transition: all 0.1s ease;
  `;
  document.body.appendChild(highlightOverlay);
}

function removeEditHighlight(): void {
  highlightOverlay?.remove();
  highlightOverlay = null;
}
