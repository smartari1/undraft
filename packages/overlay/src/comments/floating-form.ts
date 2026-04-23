import type { CommentAnchor } from './anchor.js';

export interface FloatingFormOptions {
  anchor: CommentAnchor;
  onSubmit: (body: string, anchor: CommentAnchor) => void;
  onCancel: () => void;
}

export function showFloatingCommentForm(
  shadowRoot: ShadowRoot,
  options: FloatingFormOptions,
): void {
  removeFloatingForm(shadowRoot);

  const { anchor, onSubmit, onCancel } = options;

  const backdrop = document.createElement('div');
  backdrop.className = 'undraft-floating-backdrop';
  backdrop.addEventListener('mousedown', (e) => {
    if (e.target === backdrop) onCancel();
  });

  const form = document.createElement('div');
  form.className = 'undraft-floating-form';

  // Position near the anchored element
  const { x, y, width, height } = anchor.viewportCoords;
  const formWidth = 300;
  const formEstHeight = 180;

  // Default: to the right of the element, vertically centered
  let left = x + width + 12;
  let top = y + height / 2 - 40;

  // If overflows right, place to the left
  if (left + formWidth > window.innerWidth - 16) {
    left = x - formWidth - 12;
  }
  // If still overflows (narrow viewport), center horizontally
  if (left < 16) {
    left = Math.max(16, (window.innerWidth - formWidth) / 2);
  }
  // Vertical bounds
  if (top + formEstHeight > window.innerHeight - 16) {
    top = window.innerHeight - formEstHeight - 16;
  }
  if (top < 56) top = 56;

  form.style.left = `${left}px`;
  form.style.top = `${top}px`;

  // Anchor snippet
  if (anchor.textSnippet) {
    const snippet = document.createElement('div');
    snippet.className = 'undraft-floating-snippet';
    snippet.textContent = anchor.textSnippet.length > 60
      ? anchor.textSnippet.slice(0, 60) + '...'
      : anchor.textSnippet;
    form.appendChild(snippet);
  }

  // Textarea
  const textarea = document.createElement('textarea');
  textarea.className = 'undraft-floating-textarea';
  textarea.placeholder = 'Add a comment...';
  textarea.rows = 3;
  form.appendChild(textarea);

  // Buttons
  const buttons = document.createElement('div');
  buttons.className = 'undraft-floating-buttons';

  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'undraft-floating-cancel';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.addEventListener('click', onCancel);

  const submitBtn = document.createElement('button');
  submitBtn.className = 'undraft-floating-submit';
  submitBtn.textContent = 'Comment';
  submitBtn.addEventListener('click', () => {
    const body = textarea.value.trim();
    if (!body) return;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Posting...';
    onSubmit(body, anchor);
  });

  // Cmd/Ctrl+Enter to submit, Escape to cancel
  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      submitBtn.click();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
  });

  buttons.appendChild(cancelBtn);
  buttons.appendChild(submitBtn);
  form.appendChild(buttons);
  backdrop.appendChild(form);

  shadowRoot.appendChild(backdrop);

  setTimeout(() => textarea.focus(), 50);
}

export function removeFloatingForm(shadowRoot: ShadowRoot): void {
  shadowRoot.querySelector('.undraft-floating-backdrop')?.remove();
}
