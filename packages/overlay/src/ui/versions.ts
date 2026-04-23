import { getConfig } from '../lib/config.js';

export interface VersionItem {
  id: string;
  number: number;
  title: string | null;
  source: 'upload' | 'ai_edit' | 'rollback';
  createdById: string;
  createdAt: string;
}

const SOURCE_LABELS: Record<string, string> = {
  upload: 'Uploaded',
  ai_edit: 'AI Edit',
  rollback: 'Rollback',
};

export function renderVersionTimeline(
  container: HTMLElement,
  versions: VersionItem[],
  liveVersionNumber: number
): void {
  container.innerHTML = '';

  if (versions.length === 0) {
    container.innerHTML = '<p style="color: #6b7280; text-align: center; padding: 32px 0;">No versions yet</p>';
    return;
  }

  const list = document.createElement('div');
  list.style.cssText = 'display: flex; flex-direction: column; gap: 2px;';

  // Sort newest first
  const sorted = [...versions].sort((a, b) => b.number - a.number);

  for (const version of sorted) {
    const isLive = version.number === liveVersionNumber;
    const item = createVersionItem(version, isLive);
    list.appendChild(item);
  }

  container.appendChild(list);
}

function createVersionItem(version: VersionItem, isLive: boolean): HTMLElement {
  const item = document.createElement('div');
  item.style.cssText = `
    padding: 12px 16px;
    border-radius: 8px;
    cursor: pointer;
    transition: background 0.15s;
    ${isLive ? 'background: #eef2ff; border-left: 3px solid #6366f1;' : 'border-left: 3px solid transparent;'}
  `;

  item.addEventListener('mouseenter', () => {
    if (!isLive) item.style.background = '#f9fafb';
  });
  item.addEventListener('mouseleave', () => {
    if (!isLive) item.style.background = 'transparent';
  });

  // Header row
  const header = document.createElement('div');
  header.style.cssText = 'display: flex; align-items: center; gap: 8px; margin-bottom: 4px;';

  const numberBadge = document.createElement('span');
  numberBadge.style.cssText = `
    font-size: 12px; font-weight: 600; color: ${isLive ? '#6366f1' : '#6b7280'};
    background: ${isLive ? '#e0e7ff' : '#f3f4f6'};
    padding: 2px 8px; border-radius: 4px;
  `;
  numberBadge.textContent = `v${version.number}`;

  const title = document.createElement('span');
  title.style.cssText = 'font-size: 13px; font-weight: 500; color: #1f2937; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;';
  title.textContent = version.title || `Version ${version.number}`;

  if (isLive) {
    const liveBadge = document.createElement('span');
    liveBadge.style.cssText = 'font-size: 10px; font-weight: 600; color: #059669; background: #d1fae5; padding: 2px 6px; border-radius: 4px; text-transform: uppercase;';
    liveBadge.textContent = 'Live';
    header.appendChild(numberBadge);
    header.appendChild(title);
    header.appendChild(liveBadge);
  } else {
    header.appendChild(numberBadge);
    header.appendChild(title);
  }

  // Meta row
  const meta = document.createElement('div');
  meta.style.cssText = 'display: flex; align-items: center; gap: 8px; font-size: 11px; color: #9ca3af;';

  const source = document.createElement('span');
  source.textContent = SOURCE_LABELS[version.source] || version.source;

  const time = document.createElement('span');
  time.textContent = formatRelativeTime(version.createdAt);

  meta.appendChild(source);
  meta.appendChild(document.createTextNode(' · '));
  meta.appendChild(time);

  item.appendChild(header);
  item.appendChild(meta);

  // Click to preview version
  item.addEventListener('click', () => {
    const config = getConfig();
    const url = new URL(`/project/${encodeURIComponent(config.projectSlug)}/`, window.location.origin);
    url.searchParams.set('v', String(version.number));
    window.location.href = url.toString();
  });

  return item;
}

function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}
