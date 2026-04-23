import type { CommentAnchor } from '../comments/anchor.js';

export interface CommentItem {
  id: string;
  versionId?: string | null;
  body: string;
  authorName: string;
  authorAvatar: string | null;
  anchor: CommentAnchor | null;
  parentId: string | null;
  resolved: boolean;
  createdAt: string;
}

export function renderCommentList(
  container: HTMLElement,
  comments: CommentItem[],
  onReply: (parentId: string) => void,
  onResolve: (commentId: string) => void,
  onCommentClick: (comment: CommentItem) => void,
  onAddComment?: () => void,
  viewOnly?: boolean,
  pinNumbers?: Map<string, number>,
): void {
  container.innerHTML = '';

  // Add Comment button (only when authenticated callback is provided)
  if (onAddComment) {
    const addBtn = document.createElement('button');
    addBtn.className = 'undraft-add-comment-btn';
    addBtn.style.cssText = `
      width: 100%;
      padding: 10px 16px;
      border: 2px dashed #d1d5db;
      border-radius: 8px;
      background: transparent;
      color: #6366f1;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      margin-bottom: 16px;
      transition: border-color 0.15s, background 0.15s;
    `;
    addBtn.textContent = '+ Add Comment';
    addBtn.addEventListener('mouseenter', () => {
      addBtn.style.borderColor = '#6366f1';
      addBtn.style.background = '#eef2ff';
    });
    addBtn.addEventListener('mouseleave', () => {
      addBtn.style.borderColor = '#d1d5db';
      addBtn.style.background = 'transparent';
    });
    addBtn.addEventListener('click', onAddComment);
    container.appendChild(addBtn);
  } else {
    const hint = document.createElement('p');
    hint.style.cssText = 'font-size: 12px; color: #9ca3af; text-align: center; margin-bottom: 12px;';
    hint.textContent = viewOnly ? 'You have view-only access' : 'Sign in to comment';
    container.appendChild(hint);
  }

  // Separate top-level and replies
  const topLevel = comments.filter((c) => !c.parentId);
  const replies = comments.filter((c) => c.parentId);
  const replyMap = new Map<string, CommentItem[]>();
  for (const reply of replies) {
    const existing = replyMap.get(reply.parentId!) || [];
    existing.push(reply);
    replyMap.set(reply.parentId!, existing);
  }

  if (topLevel.length === 0 && !onAddComment) {
    const emptyMsg = document.createElement('p');
    emptyMsg.style.cssText = 'color: #6b7280; text-align: center; padding: 32px 0;';
    emptyMsg.textContent = 'No comments yet.';
    container.appendChild(emptyMsg);
    return;
  }

  if (topLevel.length === 0 && onAddComment) {
    const emptyMsg = document.createElement('p');
    emptyMsg.style.cssText = 'color: #6b7280; text-align: center; padding: 16px 0;';
    emptyMsg.textContent = 'No comments yet. Click above to add one.';
    container.appendChild(emptyMsg);
    return;
  }

  for (const comment of topLevel) {
    const pinNumber = pinNumbers?.get(comment.id);
    const thread = createCommentThread(comment, replyMap.get(comment.id) || [], onReply, onResolve, onCommentClick, pinNumber);
    container.appendChild(thread);
  }
}

function createCommentThread(
  comment: CommentItem,
  replies: CommentItem[],
  onReply: (parentId: string) => void,
  onResolve: (commentId: string) => void,
  onCommentClick: (comment: CommentItem) => void,
  pinNumber?: number,
): HTMLElement {
  const thread = document.createElement('div');
  thread.dataset.commentId = comment.id;
  thread.style.cssText = `
    margin-bottom: 16px;
    ${comment.resolved ? 'opacity: 0.6;' : ''}
  `;

  thread.appendChild(createCommentElement(comment, true, onReply, onResolve, onCommentClick, pinNumber));

  // Replies
  if (replies.length > 0) {
    const repliesContainer = document.createElement('div');
    repliesContainer.style.cssText = 'margin-left: 24px; border-left: 2px solid #e5e7eb; padding-left: 12px;';

    for (const reply of replies) {
      repliesContainer.appendChild(createCommentElement(reply, false, onReply, onResolve, onCommentClick));
    }
    thread.appendChild(repliesContainer);
  }

  return thread;
}

function createCommentElement(
  comment: CommentItem,
  isTopLevel: boolean,
  onReply: (parentId: string) => void,
  onResolve: (commentId: string) => void,
  onCommentClick: (comment: CommentItem) => void,
  pinNumber?: number,
): HTMLElement {
  const el = document.createElement('div');
  el.style.cssText = 'padding: 8px 0; cursor: pointer;';
  el.addEventListener('click', () => onCommentClick(comment));

  // Author row
  const author = document.createElement('div');
  author.style.cssText = 'display: flex; align-items: center; gap: 8px; margin-bottom: 4px;';

  // Pin number badge (only for top-level comments with a pin number)
  if (isTopLevel && pinNumber != null) {
    const badge = document.createElement('div');
    badge.className = 'undraft-comment-pin-badge';
    badge.style.width = '20px';
    badge.style.height = '20px';
    badge.style.borderRadius = '50%';
    badge.style.background = '#6366f1';
    badge.style.color = 'white';
    badge.style.display = 'flex';
    badge.style.alignItems = 'center';
    badge.style.justifyContent = 'center';
    badge.style.fontSize = '10px';
    badge.style.fontWeight = '700';
    badge.style.flexShrink = '0';
    badge.textContent = String(pinNumber);
    author.appendChild(badge);
  }

  const avatar = document.createElement('div');
  avatar.style.cssText = `
    width: 24px; height: 24px; border-radius: 50%;
    background: #e0e7ff; color: #6366f1;
    display: flex; align-items: center; justify-content: center;
    font-size: 11px; font-weight: 600;
  `;
  avatar.textContent = comment.authorName.charAt(0).toUpperCase();

  const name = document.createElement('span');
  name.style.cssText = 'font-size: 12px; font-weight: 600; color: #1f2937;';
  name.textContent = comment.authorName;

  const time = document.createElement('span');
  time.style.cssText = 'font-size: 11px; color: #9ca3af;';
  time.textContent = formatTime(comment.createdAt);

  author.appendChild(avatar);
  author.appendChild(name);
  author.appendChild(time);

  // Body
  const body = document.createElement('p');
  body.style.cssText = 'font-size: 13px; color: #374151; margin: 4px 0 8px 32px; line-height: 1.5;';
  body.textContent = comment.body;

  // Actions
  const actions = document.createElement('div');
  actions.style.cssText = 'display: flex; gap: 12px; margin-left: 32px;';

  if (isTopLevel) {
    const replyBtn = createActionButton('Reply', () => {
      onReply(comment.id);
    });
    actions.appendChild(replyBtn);

    if (!comment.resolved) {
      const resolveBtn = createActionButton('Resolve', () => {
        onResolve(comment.id);
      });
      actions.appendChild(resolveBtn);
    }
  }

  el.appendChild(author);
  el.appendChild(body);
  if (actions.children.length > 0) el.appendChild(actions);

  return el;
}

function createActionButton(label: string, onClick: () => void): HTMLElement {
  const btn = document.createElement('button');
  btn.style.cssText = `
    font-size: 11px; color: #6b7280; background: none; border: none;
    cursor: pointer; padding: 0; font-weight: 500;
  `;
  btn.textContent = label;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return btn;
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'now';
  if (diffMins < 60) return `${diffMins}m`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h`;
  return `${Math.floor(diffHours / 24)}d`;
}
