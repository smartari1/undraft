export interface CommentAnchor {
  fId: string | null;
  selector: string;
  textSnippet: string;
  viewportCoords: { x: number; y: number; width: number; height: number };
  stateKey?: string;
}

export function getCurrentStateKey(): string {
  return location.hash + location.search;
}

export function captureAnchor(element: HTMLElement): CommentAnchor {
  const rect = element.getBoundingClientRect();
  return {
    fId: element.getAttribute('data-f-id'),
    selector: computeCSSSelector(element),
    textSnippet: (element.textContent || '').trim().slice(0, 100),
    viewportCoords: {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
    },
    stateKey: getCurrentStateKey() || undefined,
  };
}

/**
 * Check if an element is actually visible on screen.
 * Handles: display:none, visibility:hidden, opacity:0, zero-size elements,
 * and elements clipped by overflow:hidden ancestors (key for slide carousels).
 */
export function isElementVisible(element: HTMLElement): boolean {
  // Fast path: zero-size means display:none on element or ancestor
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;

  // Walk up the tree checking CSS visibility and overflow clipping
  let current: HTMLElement | null = element;
  while (current && current !== document.documentElement) {
    const style = getComputedStyle(current);

    if (style.display === 'none') return false;
    if (style.visibility === 'hidden') return false;
    if (style.opacity === '0') return false;

    current = current.parentElement;
  }

  // Check overflow clipping: is the element's rect inside each overflow:hidden ancestor?
  let ancestor: HTMLElement | null = element.parentElement;
  while (ancestor && ancestor !== document.documentElement) {
    const style = getComputedStyle(ancestor);
    const { overflow, overflowX, overflowY } = style;
    const clips = overflow === 'hidden' || overflowX === 'hidden' || overflowY === 'hidden'
      || overflow === 'clip' || overflowX === 'clip' || overflowY === 'clip';

    if (clips) {
      const parentRect = ancestor.getBoundingClientRect();
      // Element is fully outside the clipping ancestor
      if (
        rect.right <= parentRect.left ||
        rect.left >= parentRect.right ||
        rect.bottom <= parentRect.top ||
        rect.top >= parentRect.bottom
      ) {
        return false;
      }
    }

    ancestor = ancestor.parentElement;
  }

  return true;
}

export function resolveAnchor(anchor: CommentAnchor): HTMLElement | null {
  // Strategy 1: data-f-id (most reliable)
  if (anchor.fId) {
    const el = document.querySelector(`[data-f-id="${anchor.fId}"]`);
    if (el) return el as HTMLElement;
  }

  // Strategy 2: CSS selector
  if (anchor.selector) {
    try {
      const el = document.querySelector(anchor.selector);
      if (el) return el as HTMLElement;
    } catch {
      // Invalid selector
    }
  }

  // Strategy 3: Text content match
  if (anchor.textSnippet) {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const text = (node as HTMLElement).textContent?.trim() || '';
      if (text.startsWith(anchor.textSnippet.slice(0, 50))) {
        return node as HTMLElement;
      }
    }
  }

  return null;
}

export function computeCSSSelector(element: HTMLElement): string {
  const parts: string[] = [];
  let current: HTMLElement | null = element;

  while (current && current !== document.body) {
    let selector = current.tagName.toLowerCase();

    if (current.id) {
      selector = `#${current.id}`;
      parts.unshift(selector);
      break;
    }

    const parent: HTMLElement | null = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(
        (c: Element) => c.tagName === current!.tagName
      );
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        selector += `:nth-of-type(${index})`;
      }
    }

    parts.unshift(selector);
    current = parent;
  }

  return parts.join(' > ');
}

let highlightOverlay: HTMLElement | null = null;
let commentModeActive = false;
let onElementSelect: ((anchor: CommentAnchor) => void) | null = null;
let onCancelCallback: (() => void) | null = null;

export function startCommentMode(
  callback: (anchor: CommentAnchor) => void,
  onCancel?: () => void,
): void {
  commentModeActive = true;
  onElementSelect = callback;
  onCancelCallback = onCancel || null;
  document.body.style.cursor = 'crosshair';

  document.addEventListener('mouseover', handleHover, true);
  document.addEventListener('click', handleClick, true);
  document.addEventListener('keydown', handleEscape, true);
}

export function stopCommentMode(): void {
  commentModeActive = false;
  onElementSelect = null;
  onCancelCallback = null;
  document.body.style.cursor = '';
  removeHighlight();

  document.removeEventListener('mouseover', handleHover, true);
  document.removeEventListener('click', handleClick, true);
  document.removeEventListener('keydown', handleEscape, true);
}

function handleHover(e: MouseEvent): void {
  if (!commentModeActive) return;
  const target = e.target as HTMLElement;
  if (target.closest('[data-undraft-root]')) return;
  showHighlight(target);
}

function handleClick(e: MouseEvent): void {
  if (!commentModeActive) return;

  const target = e.target as HTMLElement;
  if (target.closest('[data-undraft-root]')) return;

  e.preventDefault();
  e.stopPropagation();

  const anchor = captureAnchor(target);
  onElementSelect?.(anchor);
}

function handleEscape(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    const cancel = onCancelCallback;
    stopCommentMode();
    cancel?.();
  }
}

function showHighlight(element: HTMLElement): void {
  removeHighlight();
  const rect = element.getBoundingClientRect();

  highlightOverlay = document.createElement('div');
  highlightOverlay.style.cssText = `
    position: fixed;
    top: ${rect.top}px;
    left: ${rect.left}px;
    width: ${rect.width}px;
    height: ${rect.height}px;
    border: 2px solid #6366f1;
    background: rgba(99, 102, 241, 0.08);
    pointer-events: none;
    z-index: 99997;
    border-radius: 4px;
    transition: all 0.1s ease;
  `;
  document.body.appendChild(highlightOverlay);
}

export function removeHighlight(): void {
  highlightOverlay?.remove();
  highlightOverlay = null;
}

/**
 * Navigate the SPA to the state where a comment was created.
 * Strategies tried in order:
 *  1. URL state navigation (hash/search stateKey)
 *  2. Scroll an overflow container
 *  3. Smart slide navigation (analyze DOM → keyboard events)
 *  4. Brute-force keyboard search (ArrowRight scan)
 */
export async function navigateToComment(anchor: CommentAnchor): Promise<HTMLElement | null> {
  // Step 1: URL state navigation if stateKey differs
  if (anchor.stateKey && anchor.stateKey !== getCurrentStateKey()) {
    applyStateKey(anchor.stateKey);
    await sleep(250);
  }

  const el = resolveAnchor(anchor);
  if (!el) return null;

  // Already visible — just scroll to it
  if (isElementVisible(el)) {
    scrollAndHighlight(el);
    return el;
  }

  // Step 2: Try scrolling an overflow container
  scrollContainerToElement(el);
  await sleep(200);
  if (isElementVisible(el)) {
    scrollAndHighlight(el);
    return el;
  }

  // Step 3: Smart slide navigation — find the slide structure and jump directly
  const slideInfo = findSlideInfo(el);
  if (slideInfo) {
    const { targetIndex, currentIndex } = slideInfo;
    if (targetIndex !== currentIndex) {
      const diff = targetIndex - currentIndex;
      const key = diff > 0 ? 'ArrowRight' : 'ArrowLeft';
      for (let i = 0; i < Math.abs(diff); i++) {
        dispatchKey(key);
        await sleep(50);
      }
      await sleep(200);
      if (isElementVisible(el)) {
        scrollAndHighlight(el);
        return el;
      }
    }
  }

  // Step 4: Brute-force — scan forward then backward with keyboard events
  if (await scanForElement(el, 'ArrowRight', 30)) {
    scrollAndHighlight(el);
    return el;
  }
  if (await scanForElement(el, 'ArrowLeft', 60)) {
    scrollAndHighlight(el);
    return el;
  }

  return null;
}

// --- Navigation helpers ---

function scrollAndHighlight(el: HTMLElement): void {
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.add('undraft-anchor-highlight');
  setTimeout(() => el.classList.remove('undraft-anchor-highlight'), 2000);
}

/**
 * Analyze DOM to find the slide container for an element.
 * Walks up from the element looking for a hidden ancestor whose parent
 * has visible siblings (the hallmark of a slide/carousel container).
 */
function findSlideInfo(el: HTMLElement): { targetIndex: number; currentIndex: number } | null {
  let current: HTMLElement | null = el;

  while (current && current.parentElement && current.parentElement !== document.body) {
    const parent: HTMLElement = current.parentElement;
    const siblings = Array.from(parent.children) as HTMLElement[];

    if (siblings.length < 2) {
      current = parent;
      continue;
    }

    // Check if current node is hidden (part of a slide that's not active)
    const rect = current.getBoundingClientRect();
    const style = getComputedStyle(current);
    const isHidden =
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.opacity === '0' ||
      (rect.width === 0 && rect.height === 0);

    if (!isHidden) {
      current = parent;
      continue;
    }

    // Verify siblings share the same tag (slide pattern)
    const tag = current.tagName;
    const sameTag = siblings.filter((s) => s.tagName === tag);
    if (sameTag.length < siblings.length * 0.5) {
      current = parent;
      continue;
    }

    // Find the currently visible slide
    const currentIndex = siblings.findIndex((s) => {
      if (s === current) return false;
      const sr = s.getBoundingClientRect();
      if (sr.width === 0 && sr.height === 0) return false;
      const ss = getComputedStyle(s);
      return ss.display !== 'none' && ss.visibility !== 'hidden' && ss.opacity !== '0';
    });

    if (currentIndex >= 0) {
      return { targetIndex: siblings.indexOf(current), currentIndex };
    }

    current = parent;
  }

  return null;
}

function dispatchKey(key: string): void {
  const opts: KeyboardEventInit = { key, bubbles: true, cancelable: true };
  document.dispatchEvent(new KeyboardEvent('keydown', opts));
  document.dispatchEvent(new KeyboardEvent('keyup', opts));
}

async function scanForElement(el: HTMLElement, direction: string, maxSteps: number): Promise<boolean> {
  for (let i = 0; i < maxSteps; i++) {
    dispatchKey(direction);
    await sleep(60);
    if (isElementVisible(el)) return true;
  }
  return false;
}

function applyStateKey(stateKey: string): void {
  let hash = '';
  let search = '';

  if (stateKey.startsWith('#')) {
    const qIdx = stateKey.indexOf('?');
    if (qIdx >= 0) {
      hash = stateKey.substring(0, qIdx);
      search = stateKey.substring(qIdx);
    } else {
      hash = stateKey;
    }
  } else if (stateKey.startsWith('?')) {
    search = stateKey;
  }

  if (hash && hash !== location.hash) {
    location.hash = hash;
  }
  if (search !== location.search) {
    const url = new URL(location.href);
    url.search = search;
    history.replaceState(history.state, '', url.toString());
  }
}

function scrollContainerToElement(element: HTMLElement): void {
  let parent = element.parentElement;
  while (parent && parent !== document.documentElement) {
    const style = getComputedStyle(parent);
    const { overflow, overflowX, overflowY } = style;
    const scrollable =
      overflow === 'auto' || overflow === 'scroll' || overflow === 'hidden' ||
      overflowX === 'auto' || overflowX === 'scroll' || overflowX === 'hidden' ||
      overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'hidden';

    if (scrollable && (parent.scrollWidth > parent.clientWidth || parent.scrollHeight > parent.clientHeight)) {
      const parentRect = parent.getBoundingClientRect();
      const elRect = element.getBoundingClientRect();
      parent.scrollTo({
        left: parent.scrollLeft + (elRect.left - parentRect.left) - (parentRect.width - elRect.width) / 2,
        top: parent.scrollTop + (elRect.top - parentRect.top) - (parentRect.height - elRect.height) / 2,
        behavior: 'smooth',
      });
      return;
    }
    parent = parent.parentElement;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
