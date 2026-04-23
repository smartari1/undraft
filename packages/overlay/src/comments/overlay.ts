import { resolveAnchor, isElementVisible, type CommentAnchor } from './anchor.js';

export interface CommentPin {
  commentId: string;
  number: number;
  anchor: CommentAnchor;
}

let activePinRefs: { el: HTMLElement; target: Element }[] = [];

export function renderCommentPins(
  shadowRoot: ShadowRoot,
  pins: CommentPin[],
  onPinClick: (commentId: string) => void
): void {
  // Remove existing pins
  shadowRoot.querySelectorAll('.undraft-pin').forEach((el) => el.remove());
  activePinRefs = [];

  for (const pin of pins) {
    const element = resolveAnchor(pin.anchor);
    if (!element) continue;

    // Skip pins for elements that aren't visible (e.g. on an inactive slide)
    if (!isElementVisible(element)) continue;

    const rect = element.getBoundingClientRect();
    const pinEl = createPinElement(pin.number, rect);

    pinEl.addEventListener('click', () => onPinClick(pin.commentId));
    shadowRoot.appendChild(pinEl);

    activePinRefs.push({ el: pinEl, target: element });
  }
}

/** Lightweight position update — no DOM creation, no anchor resolution. Call via rAF on scroll. */
export function updatePinPositions(): void {
  for (const { el, target } of activePinRefs) {
    if (!target.isConnected || !isElementVisible(target as HTMLElement)) {
      el.style.display = 'none';
      continue;
    }
    el.style.display = 'flex';
    const rect = target.getBoundingClientRect();
    el.style.top = `${rect.top - 8}px`;
    el.style.left = `${rect.right - 8}px`;
  }
}

function createPinElement(number: number, rect: DOMRect): HTMLElement {
  const pin = document.createElement('div');
  pin.className = 'undraft-pin';
  pin.style.cssText = `
    position: fixed;
    top: ${rect.top - 8}px;
    left: ${rect.right - 8}px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #6366f1;
    color: white;
    font-size: 10px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    z-index: 99996;
    box-shadow: 0 2px 4px rgba(0,0,0,0.2);
    transition: transform 0.15s;
  `;
  pin.textContent = String(number);

  pin.addEventListener('mouseenter', () => {
    pin.style.transform = 'scale(1.2)';
  });
  pin.addEventListener('mouseleave', () => {
    pin.style.transform = 'scale(1)';
  });

  return pin;
}
