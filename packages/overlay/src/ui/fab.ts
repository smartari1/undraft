const UNDRAFT_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/></svg>`;

export function createFAB(onClick: () => void): HTMLElement {
  const button = document.createElement('button');
  button.className = 'undraft-fab';
  button.innerHTML = UNDRAFT_ICON;
  button.title = 'Open Undraft panel (Ctrl+.)';
  button.addEventListener('click', onClick);
  return button;
}

export function updateBadge(fab: HTMLElement, count: number): void {
  const existing = fab.querySelector('.undraft-fab-badge');
  if (existing) existing.remove();

  if (count > 0) {
    const badge = document.createElement('span');
    badge.className = 'undraft-fab-badge';
    badge.textContent = count > 99 ? '99+' : String(count);
    fab.appendChild(badge);
  }
}
