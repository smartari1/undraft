import type { UndraftConfig } from '../lib/config.js';
import { updateProject } from '../lib/api.js';

export type HeaderAction = 'upload' | 'annotate' | 'edit' | 'comments' | 'history' | 'analytics' | 'share' | 'help' | 'download';

export interface IslandCallbacks {
  onAction: (action: HeaderAction) => void;
}

export interface IslandElements {
  leftIsland: HTMLElement;
  centerIsland: HTMLElement | null;
  rightIsland: HTMLElement;
}

const ICONS: Record<HeaderAction, string> = {
  upload: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  // annotate = "add a new comment" — speech bubble with a plus inside
  annotate: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="9" y1="10" x2="15" y2="10"/><line x1="12" y1="7" x2="12" y2="13"/></svg>`,
  edit: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>`,
  // comments = "open the comments list" — two stacked speech bubbles
  comments: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4c0-1.1.9-2 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/></svg>`,
  history: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  analytics: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
  share: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`,
  help: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  download: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
};

const HEADER_CLOSE_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

const MORE_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>`;

const LABELS: Record<HeaderAction, string> = {
  upload: 'Upload',
  annotate: 'Add comment',
  edit: 'Edit',
  comments: 'Comments list',
  history: 'History',
  analytics: 'Analytics',
  share: 'Share',
  help: 'Tour',
  download: 'Download',
};

const UNDRAFT_LOGO = `<img src="/undraft-logo.png" alt="Undraft" style="height:36px;width:auto;" />`;

// --- Owner Islands ---

export function createOwnerIslands(config: UndraftConfig, callbacks: IslandCallbacks): IslandElements {
  const leftIsland = document.createElement('div');
  leftIsland.className = 'undraft-island undraft-island-left';

  const logo = document.createElement('a');
  logo.className = 'undraft-header-logo';
  logo.href = '/dashboard';
  logo.innerHTML = UNDRAFT_LOGO;
  logo.title = 'Back to Dashboard';
  logo.addEventListener('click', (e) => {
    e.preventDefault();
    window.location.href = '/dashboard';
  });

  const divider = document.createElement('div');
  divider.className = 'undraft-header-divider';

  const nameWrapper = document.createElement('div');
  nameWrapper.className = 'undraft-header-name-wrapper';

  const name = document.createElement('span');
  name.className = 'undraft-header-name';
  name.textContent = config.projectName || config.projectSlug;
  name.title = 'Click to rename';

  const nameInput = document.createElement('input');
  nameInput.className = 'undraft-header-name-input';
  nameInput.type = 'text';
  nameInput.value = config.projectName || config.projectSlug;
  nameInput.style.display = 'none';

  let currentName = config.projectName || config.projectSlug;

  function startEditing() {
    nameInput.value = currentName;
    name.style.display = 'none';
    nameInput.style.display = 'block';
    // Lift the left island above center/right on mobile so the input can
    // overlay the edit/annotate buttons while the user types.
    leftIsland.classList.add('editing-name');
    nameInput.focus();
    nameInput.select();
  }

  async function finishEditing() {
    const newName = nameInput.value.trim();
    nameInput.style.display = 'none';
    name.style.display = '';
    leftIsland.classList.remove('editing-name');

    if (!newName || newName === currentName) {
      nameInput.value = currentName;
      return;
    }

    name.textContent = newName;
    const previousName = currentName;
    currentName = newName;

    try {
      const result = await updateProject(config.projectSlug, { name: newName });
      if (result.project?.slug && result.project.slug !== config.projectSlug) {
        window.location.href = `/project/${result.project.slug}/`;
        return;
      }
    } catch {
      name.textContent = previousName;
      currentName = previousName;
      nameInput.value = previousName;
    }
  }

  function cancelEditing() {
    nameInput.value = currentName;
    nameInput.style.display = 'none';
    name.style.display = '';
    leftIsland.classList.remove('editing-name');
  }

  name.addEventListener('click', startEditing);
  nameInput.addEventListener('blur', finishEditing);
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      nameInput.blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEditing();
    }
  });

  nameWrapper.appendChild(name);
  nameWrapper.appendChild(nameInput);

  leftIsland.appendChild(logo);
  leftIsland.appendChild(divider);
  leftIsland.appendChild(nameWrapper);

  // Center island: mode-toggle actions (edit, add comment)
  const centerIsland = buildCenterIsland(['edit', 'annotate'], callbacks.onAction);

  // Right island: view/navigation actions
  const rightIsland = document.createElement('div');
  rightIsland.className = 'undraft-island undraft-island-right';

  const rightActions: HeaderAction[] = ['upload', 'comments', 'history', 'analytics', 'share', 'help'];

  for (const action of rightActions) {
    const btn = document.createElement('button');
    btn.className = 'undraft-header-btn';
    btn.dataset.action = action;
    btn.title = LABELS[action];
    btn.innerHTML = ICONS[action];
    btn.addEventListener('click', () => callbacks.onAction(action));
    rightIsland.appendChild(btn);
  }

  // Overflow menu for mobile
  const moreBtn = document.createElement('button');
  moreBtn.className = 'undraft-header-btn undraft-header-more-btn';
  moreBtn.title = 'More';
  moreBtn.innerHTML = MORE_ICON;

  const menu = document.createElement('div');
  menu.className = 'undraft-header-menu';

  // Mobile overflow menu carries everything: center-island mode toggles first,
  // then right-island view actions. On narrow screens the center island is
  // hidden by CSS, so this menu becomes the user's only path to edit/annotate.
  const allMenuActions: HeaderAction[] = ['edit', 'annotate', ...rightActions];
  for (const action of allMenuActions) {
    const item = document.createElement('button');
    item.className = 'undraft-header-menu-item';
    item.dataset.action = action;
    item.innerHTML = `${ICONS[action]}<span>${LABELS[action]}</span>`;
    item.addEventListener('click', () => {
      menu.classList.remove('open');
      callbacks.onAction(action);
    });
    menu.appendChild(item);
  }

  moreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    menu.classList.toggle('open');
  });

  document.addEventListener('click', () => {
    menu.classList.remove('open');
  });

  rightIsland.appendChild(moreBtn);
  rightIsland.appendChild(menu);

  return { leftIsland, centerIsland, rightIsland };
}

/** Build the center island that groups mode-toggle actions. */
function buildCenterIsland(actions: HeaderAction[], onAction: (a: HeaderAction) => void): HTMLElement | null {
  if (actions.length === 0) return null;
  const island = document.createElement('div');
  island.className = 'undraft-island undraft-island-center';
  for (const action of actions) {
    const btn = document.createElement('button');
    btn.className = 'undraft-header-btn';
    btn.dataset.action = action;
    btn.title = LABELS[action];
    btn.innerHTML = ICONS[action];
    btn.addEventListener('click', () => onAction(action));
    island.appendChild(btn);
  }
  return island;
}

// --- Visitor Islands ---

export type VisitorAction = 'comments' | 'upload' | 'download' | 'history' | 'edit' | 'annotate';

export function createVisitorIslands(config: UndraftConfig, callbacks: { onAction: (action: VisitorAction) => void }): IslandElements {
  const leftIsland = document.createElement('div');
  leftIsland.className = 'undraft-island undraft-island-left';

  const logo = document.createElement('a');
  logo.className = 'undraft-header-logo';
  logo.href = 'https://undraft.page';
  logo.innerHTML = UNDRAFT_LOGO;
  logo.title = 'Undraft';
  logo.target = '_blank';
  logo.rel = 'noopener noreferrer';

  const divider = document.createElement('div');
  divider.className = 'undraft-header-divider';

  const name = document.createElement('span');
  name.className = 'undraft-header-name undraft-header-name-readonly';
  name.textContent = config.projectName || config.projectSlug;

  leftIsland.appendChild(logo);
  leftIsland.appendChild(divider);
  leftIsland.appendChild(name);

  // Center island: mode-toggle actions. Hidden entirely if the visitor has
  // neither edit nor comment permissions.
  const centerActions: HeaderAction[] = [];
  if (config.canEdit) centerActions.push('edit');
  if (config.canComment) centerActions.push('annotate');
  const centerIsland = buildCenterIsland(centerActions, (a) => callbacks.onAction(a as VisitorAction));

  // Right island: view / navigation actions
  const rightIsland = document.createElement('div');
  rightIsland.className = 'undraft-island undraft-island-right';

  const visitorActions: VisitorAction[] = [];
  if (config.canUpload) visitorActions.push('upload');
  if (config.canDownload) visitorActions.push('download');
  visitorActions.push('comments');
  if (config.canDownload) visitorActions.push('history');

  for (const action of visitorActions) {
    const btn = document.createElement('button');
    btn.className = 'undraft-header-btn';
    btn.dataset.action = action;
    btn.title = LABELS[action];
    btn.innerHTML = ICONS[action];
    btn.addEventListener('click', () => callbacks.onAction(action));
    rightIsland.appendChild(btn);
  }

  return { leftIsland, centerIsland, rightIsland };
}

// --- Edit mode state (toggles the pencil header button into an X exit button) ---

export function setEditModeActive(container: HTMLElement, active: boolean): void {
  const btn = container.querySelector('.undraft-header-btn[data-action="edit"]') as HTMLElement | null;
  if (!btn) return;
  if (active) {
    btn.classList.add('active');
    btn.innerHTML = HEADER_CLOSE_ICON;
    btn.title = 'Exit edit mode';
  } else {
    btn.classList.remove('active');
    btn.innerHTML = ICONS.edit;
    btn.title = LABELS.edit;
  }
}

// --- Comment mode state (toggles the add-comment header button into an X) ---

export function setCommentModeActive(container: HTMLElement, active: boolean): void {
  const btn = container.querySelector('.undraft-header-btn[data-action="annotate"]') as HTMLElement | null;
  if (!btn) return;
  if (active) {
    btn.classList.add('active');
    btn.innerHTML = HEADER_CLOSE_ICON;
    btn.title = 'Exit comment mode';
  } else {
    btn.classList.remove('active');
    btn.innerHTML = ICONS.annotate;
    btn.title = LABELS.annotate;
  }
}

// --- Comment badge on right island ---

export function updateCommentBadge(container: HTMLElement, count: number): void {
  const btn = container.querySelector('[data-action="comments"]');
  if (!btn) return;

  const existing = btn.querySelector('.undraft-header-badge');
  if (existing) existing.remove();

  if (count > 0) {
    const badge = document.createElement('span');
    badge.className = 'undraft-header-badge';
    badge.textContent = count > 99 ? '99+' : String(count);
    btn.appendChild(badge);
  }
}
