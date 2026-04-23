export type PanelTab = 'versions' | 'comments' | 'analytics';

export interface PanelOptions {
  projectName: string;
  isOwner: boolean;
  onClose: () => void;
  onTabChange: (tab: PanelTab) => void;
}

export function createPanel(options: PanelOptions): HTMLElement {
  const { projectName, isOwner, onClose, onTabChange } = options;

  const panel = document.createElement('div');
  panel.className = 'undraft-panel has-header';

  // Header
  const header = document.createElement('div');
  header.className = 'undraft-panel-header';

  const title = document.createElement('span');
  title.className = 'undraft-panel-title';
  title.textContent = projectName || 'Undraft';

  const closeBtn = document.createElement('button');
  closeBtn.className = 'undraft-panel-close';
  closeBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>`;
  closeBtn.addEventListener('click', onClose);

  header.appendChild(title);
  header.appendChild(closeBtn);

  // Tabs
  const tabs = document.createElement('div');
  tabs.className = 'undraft-tabs';

  const versionsTab = createTabButton('Versions', 'versions', true, tabs, onTabChange);
  const commentsTab = createTabButton('Comments', 'comments', false, tabs, onTabChange);
  tabs.appendChild(versionsTab);
  tabs.appendChild(commentsTab);

  if (isOwner) {
    const analyticsTab = createTabButton('Analytics', 'analytics', false, tabs, onTabChange);
    tabs.appendChild(analyticsTab);
  }

  // Content
  const content = document.createElement('div');
  content.className = 'undraft-panel-content';
  content.dataset.tab = 'versions';

  panel.appendChild(header);
  panel.appendChild(tabs);
  panel.appendChild(content);

  return panel;
}

function createTabButton(label: string, id: PanelTab, active: boolean, tabsContainer: HTMLElement, onTabChange: (tab: PanelTab) => void): HTMLElement {
  const button = document.createElement('button');
  button.className = `undraft-tab${active ? ' active' : ''}`;
  button.textContent = label;
  button.dataset.tab = id;
  button.addEventListener('click', () => {
    tabsContainer.querySelectorAll('.undraft-tab').forEach((t) => t.classList.remove('active'));
    button.classList.add('active');
    onTabChange(id);
  });
  return button;
}

export function activateTab(panel: HTMLElement, tab: PanelTab): void {
  const tabsContainer = panel.querySelector('.undraft-tabs');
  if (tabsContainer) {
    tabsContainer.querySelectorAll('.undraft-tab').forEach((t) => {
      t.classList.remove('active');
      if ((t as HTMLElement).dataset.tab === tab) {
        t.classList.add('active');
      }
    });
  }
  const content = panel.querySelector('.undraft-panel-content') as HTMLElement;
  if (content) {
    content.dataset.tab = tab;
  }
}

export function togglePanel(panel: HTMLElement, open?: boolean): boolean {
  const isOpen = panel.classList.contains('open');
  const shouldOpen = open !== undefined ? open : !isOpen;

  if (shouldOpen) {
    panel.classList.add('open');
  } else {
    panel.classList.remove('open');
  }

  // Persist state
  try {
    localStorage.setItem('undraft-panel-open', String(shouldOpen));
  } catch {
    // localStorage not available
  }

  return shouldOpen;
}

export function getPanelContent(panel: HTMLElement): HTMLElement | null {
  return panel.querySelector('.undraft-panel-content');
}
