/**
 * Floating Save/Cancel toolbar for inline text editing.
 * Rendered inside the Shadow DOM, positioned relative to the editing element.
 */

const TOOLBAR_CLASS = 'undraft-edit-toolbar';

export function showEditToolbar(
  shadowRoot: ShadowRoot,
  targetRect: DOMRect,
  onSave: () => void,
  onCancel: () => void,
): HTMLElement {
  removeEditToolbar(shadowRoot);

  const toolbar = document.createElement('div');
  toolbar.className = TOOLBAR_CLASS;

  // Position above the element, centered
  const top = targetRect.top - 44;
  const left = targetRect.left + targetRect.width / 2;

  toolbar.style.cssText = `
    position: fixed;
    top: ${Math.max(8, top)}px;
    left: ${left}px;
    transform: translateX(-50%);
    display: flex;
    gap: 6px;
    padding: 6px 10px;
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    z-index: 99998;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  `;

  const saveBtn = document.createElement('button');
  saveBtn.textContent = 'Save';
  saveBtn.style.cssText = `
    padding: 4px 14px;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 500;
    border: none;
    background: #6366f1;
    color: white;
    cursor: pointer;
    line-height: 1.4;
  `;
  saveBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onSave();
  });

  const cancelBtn = document.createElement('button');
  cancelBtn.textContent = 'Cancel';
  cancelBtn.style.cssText = `
    padding: 4px 14px;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 500;
    border: 1px solid #d1d5db;
    background: white;
    color: #6b7280;
    cursor: pointer;
    line-height: 1.4;
  `;
  cancelBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onCancel();
  });

  toolbar.appendChild(saveBtn);
  toolbar.appendChild(cancelBtn);
  shadowRoot.appendChild(toolbar);

  return toolbar;
}

export function removeEditToolbar(shadowRoot: ShadowRoot): void {
  shadowRoot.querySelector(`.${TOOLBAR_CLASS}`)?.remove();
}

/**
 * Reposition the toolbar to follow the element (e.g. after scroll).
 */
export function repositionToolbar(shadowRoot: ShadowRoot, targetRect: DOMRect): void {
  const toolbar = shadowRoot.querySelector(`.${TOOLBAR_CLASS}`) as HTMLElement | null;
  if (!toolbar) return;

  const top = targetRect.top - 44;
  const left = targetRect.left + targetRect.width / 2;
  toolbar.style.top = `${Math.max(8, top)}px`;
  toolbar.style.left = `${left}px`;
}
