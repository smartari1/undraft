import type { CommentAnchor } from './anchor.js';

export function createCommentForm(
  anchor: CommentAnchor,
  onSubmit: (body: string, anchor: CommentAnchor) => void,
  onCancel: () => void
): HTMLElement {
  const form = document.createElement('div');
  form.style.cssText = `
    padding: 16px;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    background: white;
    margin-bottom: 12px;
  `;

  // Anchor indicator
  const anchorInfo = document.createElement('div');
  anchorInfo.style.cssText = 'font-size: 11px; color: #6b7280; margin-bottom: 8px; display: flex; align-items: center; gap: 4px;';
  anchorInfo.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4l3 3"/></svg>`;
  anchorInfo.appendChild(document.createTextNode(
    anchor.textSnippet ? `Commenting on: "${anchor.textSnippet.slice(0, 40)}..."` : 'Commenting on element'
  ));

  // Textarea
  const textarea = document.createElement('textarea');
  textarea.style.cssText = `
    width: 100%;
    min-height: 80px;
    padding: 8px 12px;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    font-size: 13px;
    font-family: inherit;
    resize: vertical;
    outline: none;
    transition: border-color 0.15s;
  `;
  textarea.placeholder = 'Leave a comment...';
  textarea.addEventListener('focus', () => {
    textarea.style.borderColor = '#6366f1';
  });
  textarea.addEventListener('blur', () => {
    textarea.style.borderColor = '#d1d5db';
  });

  // Buttons
  const buttons = document.createElement('div');
  buttons.style.cssText = 'display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px;';

  const cancelBtn = document.createElement('button');
  cancelBtn.style.cssText = `
    padding: 6px 12px; border-radius: 6px; font-size: 13px;
    border: 1px solid #d1d5db; background: white; cursor: pointer; color: #6b7280;
  `;
  cancelBtn.textContent = 'Cancel';
  cancelBtn.addEventListener('click', onCancel);

  const submitBtn = document.createElement('button');
  submitBtn.style.cssText = `
    padding: 6px 12px; border-radius: 6px; font-size: 13px;
    border: none; background: #6366f1; color: white; cursor: pointer; font-weight: 500;
  `;
  submitBtn.textContent = 'Comment';
  submitBtn.addEventListener('click', () => {
    const body = textarea.value.trim();
    if (!body) return;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Posting...';
    onSubmit(body, anchor);
  });

  buttons.appendChild(cancelBtn);
  buttons.appendChild(submitBtn);

  form.appendChild(anchorInfo);
  form.appendChild(textarea);
  form.appendChild(buttons);

  // Auto-focus
  setTimeout(() => textarea.focus(), 100);

  return form;
}
