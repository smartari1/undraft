import { driver, type DriveStep, type Config, type Driver } from 'driver.js';
import driverCSS from 'driver.js/dist/driver.css?inline';

const TOUR_KEY = 'undraft-tour-completed';

let activeDriver: Driver | null = null;
let destroyingForRestart = false;

export interface TourActions {
  showPanel: (tab: 'comments' | 'versions' | 'analytics') => void;
  hidePanel: () => void;
  showUploadModal: () => void;
  hideUploadModal: () => void;
  showShareModal: () => void;
  hideShareModal: () => void;
}

const CUSTOM_STYLES = `
  .driver-popover {
    background: white;
    border-radius: 12px;
    box-shadow: 0 8px 30px rgba(0, 0, 0, 0.12);
    border: 1px solid #e5e7eb;
    max-width: 320px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    z-index: 100004 !important;
  }

  .driver-popover-title {
    font-size: 15px;
    font-weight: 600;
    color: #1f2937;
    font-family: inherit;
  }

  .driver-popover-description {
    font-size: 13px;
    color: #6b7280;
    line-height: 1.5;
    font-family: inherit;
  }

  .driver-popover-progress-text {
    font-size: 12px;
    color: #9ca3af;
    font-weight: 500;
  }

  .driver-popover-prev-btn {
    background: white;
    color: #374151;
    border: 1px solid #d1d5db;
    padding: 6px 14px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
  }

  .driver-popover-prev-btn:hover {
    background: #f9fafb;
  }

  .driver-popover-next-btn,
  .driver-popover-done-btn {
    background: #6366f1;
    color: white;
    border: none;
    padding: 6px 14px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
  }

  .driver-popover-next-btn:hover,
  .driver-popover-done-btn:hover {
    background: #4f46e5;
  }

  .driver-popover-close-btn {
    color: #9ca3af;
  }

  .driver-popover-close-btn:hover {
    color: #1f2937;
  }

  .driver-overlay {
    z-index: 100003 !important;
  }

  .driver-active-element {
    z-index: 100003 !important;
  }
`;

function injectStyles(): void {
  if (!document.getElementById('undraft-driver-css')) {
    const base = document.createElement('style');
    base.id = 'undraft-driver-css';
    base.textContent = driverCSS;
    document.head.appendChild(base);
  }

  if (!document.getElementById('undraft-driver-custom')) {
    const custom = document.createElement('style');
    custom.id = 'undraft-driver-custom';
    custom.textContent = CUSTOM_STYLES;
    document.head.appendChild(custom);
  }
}

function cleanupAll(actions: TourActions) {
  actions.hidePanel();
  actions.hideUploadModal();
  actions.hideShareModal();
}

interface StepDef {
  selector: string;
  title: string;
  description: string;
  side: 'top' | 'bottom' | 'left' | 'right';
  align: 'start' | 'center' | 'end';
  /** If set, called inside element() to open the feature before highlighting */
  action?: (actions: TourActions) => void;
  /** If true, the element is created by the action (always include, don't pre-filter) */
  dynamic?: boolean;
  /** If set, refresh the highlight after this delay (ms) to recalculate size after async content loads */
  refreshDelay?: number;
}

const STEP_DEFS: StepDef[] = [
  {
    selector: '.undraft-island-left .undraft-header-logo',
    title: 'Back to Dashboard',
    description: 'Click the logo to return to your projects dashboard.',
    side: 'bottom',
    align: 'start',
  },
  {
    selector: '.undraft-island-left .undraft-header-name-wrapper',
    title: 'Rename Project',
    description: 'Click the name to rename your project. Changes save automatically.',
    side: 'bottom',
    align: 'start',
  },
  {
    selector: '.undraft-island-center [data-action="edit"]',
    title: 'Edit Text Inline',
    description: 'Click the pencil to enter edit mode. Hover over text to highlight it, then click to edit inline. Each save creates a new version.',
    side: 'bottom',
    align: 'center',
  },
  {
    selector: '.undraft-island-center [data-action="annotate"]',
    title: 'Add Comments',
    description: 'Click the bubble to enter comment mode, then click any element on the page to leave feedback.',
    side: 'bottom',
    align: 'center',
  },
  {
    selector: '.undraft-island-right [data-action="comments"]',
    title: 'Comments List',
    description: 'Open the full comments panel to browse threads, reply, resolve, or jump to any comment.',
    side: 'bottom',
    align: 'center',
  },
  {
    selector: '.undraft-upload-modal',
    title: 'Upload New Version',
    description: 'Drag and drop a ZIP or HTML file to create a new version.',
    side: 'left',
    align: 'center',
    action: (a) => a.showUploadModal(),
    dynamic: true,
  },
  {
    selector: '.undraft-panel',
    title: 'Comments Panel',
    description: 'All comments appear here. Reply, resolve threads, or click a comment to jump to it.',
    side: 'left',
    align: 'center',
    action: (a) => a.showPanel('comments'),
  },
  {
    selector: '.undraft-panel',
    title: 'Version History',
    description: 'Every version is saved here. Browse the timeline to see how your project evolved.',
    side: 'left',
    align: 'center',
    action: (a) => a.showPanel('versions'),
  },
  {
    selector: '.undraft-panel',
    title: 'Analytics',
    description: 'Track page views, unique visitors, and engagement metrics.',
    side: 'left',
    align: 'center',
    action: (a) => a.showPanel('analytics'),
  },
  {
    selector: '.undraft-share-modal',
    title: 'Share & Permissions',
    description: 'Set your project to public or restricted. Add collaborators by email.',
    side: 'left',
    align: 'center',
    action: (a) => a.showShareModal(),
    dynamic: true,
    refreshDelay: 300,
  },
];

function buildSteps(shadowRoot: ShadowRoot, actions: TourActions): DriveStep[] {
  return STEP_DEFS
    .filter((d) => d.dynamic || shadowRoot.querySelector(d.selector))
    .map((d): DriveStep => ({
      element: () => {
        cleanupAll(actions);
        if (d.action) d.action(actions);
        return shadowRoot.querySelector(d.selector) as Element;
      },
      popover: { title: d.title, description: d.description, side: d.side, align: d.align },
      // Recalculate highlight size after async content finishes rendering
      ...(d.refreshDelay && {
        onHighlighted: () => {
          setTimeout(() => activeDriver?.refresh(), d.refreshDelay);
        },
      }),
    }));
}

function startTour(shadowRoot: ShadowRoot, actions: TourActions): void {
  // Destroy any existing tour before starting a new one
  if (activeDriver?.isActive()) {
    destroyingForRestart = true;
    activeDriver.destroy();
    destroyingForRestart = false;
  }

  injectStyles();

  const steps = buildSteps(shadowRoot, actions);
  if (steps.length === 0) return;

  // Disable panel slide animation during tour for instant open/close
  const panel = shadowRoot.querySelector('.undraft-panel') as HTMLElement | null;
  panel?.style.setProperty('transition', 'none', 'important');

  const config: Config = {
    showProgress: true,
    showButtons: ['next', 'previous', 'close'],
    progressText: '{{current}} of {{total}}',
    nextBtnText: 'Next',
    prevBtnText: 'Back',
    doneBtnText: 'Done',
    allowClose: true,
    overlayOpacity: 0.5,
    stagePadding: 8,
    stageRadius: 8,
    popoverOffset: 12,
    steps,
    onDestroyed: () => {
      activeDriver = null;
      // Restore panel animation and clean up any open features
      panel?.style.removeProperty('transition');
      cleanupAll(actions);
      // Don't mark complete if we're just restarting the tour
      if (destroyingForRestart) return;
      try {
        localStorage.setItem(TOUR_KEY, 'true');
      } catch {
        // localStorage unavailable
      }
    },
  };

  activeDriver = driver(config);
  activeDriver.drive();
}

export function initTour(shadowRoot: ShadowRoot, actions: TourActions): void {
  try {
    if (localStorage.getItem(TOUR_KEY) === 'true') return;
  } catch {
    return;
  }

  // Wait for header to fully render
  setTimeout(() => startTour(shadowRoot, actions), 600);
}

export function replayTour(shadowRoot: ShadowRoot, actions: TourActions): void {
  startTour(shadowRoot, actions);
}
