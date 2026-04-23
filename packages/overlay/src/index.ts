import { getConfig } from './lib/config.js';
import { createShell } from './ui/shell.js';
import { createPanel, togglePanel, activateTab, getPanelContent, type PanelTab } from './ui/panel.js';
import { createOwnerIslands, createVisitorIslands, setCommentModeActive, setEditModeActive, type HeaderAction } from './ui/header.js';
import { showUploadModal } from './ui/upload-modal.js';
import { renderAnalytics } from './ui/analytics-panel.js';
import { showShareModal } from './ui/share-dropdown.js';
import { AnalyticsCollector } from './analytics/collector.js';
import { listVersions, listComments, createComment, resolveComment } from './lib/api.js';
import { renderVersionTimeline, type VersionItem } from './ui/versions.js';
import { renderCommentList, type CommentItem } from './ui/comments.js';
import { startCommentMode, stopCommentMode, resolveAnchor, removeHighlight, navigateToComment, type CommentAnchor } from './comments/anchor.js';
import { startEditMode, stopEditMode, setEditingElement } from './editing/mode.js';
import { showEditToolbar, removeEditToolbar, repositionToolbar } from './editing/toolbar.js';
import { applyTextEdit } from './lib/api.js';
import { renderCommentPins, updatePinPositions, type CommentPin } from './comments/overlay.js';
import { showFloatingCommentForm, removeFloatingForm } from './comments/floating-form.js';
import { initTour, replayTour, type TourActions } from './ui/tour.js';

function init() {
  const config = getConfig();
  if (!config.projectId) return;

  const { shadowRoot } = createShell();

  // Prevent keyboard events from overlay text inputs leaking to the host SPA.
  // E.g., spacebar advancing slides, arrow keys triggering navigation, etc.
  for (const evt of ['keydown', 'keyup', 'keypress'] as const) {
    shadowRoot.addEventListener(evt, (e) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') {
        e.stopPropagation();
      }
    });
  }

  let currentTab: PanelTab = 'versions';
  let commentModeActive = false;
  let cachedComments: CommentItem[] = [];
  let cachedVersions: VersionItem[] = [];
  let activeCommentVersionId: string = config.versionId || '';
  let centerIslandEl: HTMLElement | null = null;
  let rightIslandEl: HTMLElement | null = null;

  const panel = createPanel({
    projectName: config.projectName || config.projectSlug,
    isOwner: config.isOwner,
    onClose: () => togglePanel(panel, false),
    onTabChange: (tab) => {
      currentTab = tab;
      loadTabContent(tab);
    },
  });

  // --- Light DOM styles for anchor highlight animation ---
  const lightStyles = document.createElement('style');
  lightStyles.textContent = `
    .undraft-anchor-highlight {
      outline: 2px solid #6366f1 !important;
      outline-offset: 2px;
      animation: undraft-anchor-flash 1.5s ease-out;
    }
    @keyframes undraft-anchor-flash {
      0%, 50% { background-color: rgba(99, 102, 241, 0.12); }
      100% { background-color: transparent; }
    }
  `;
  document.head.appendChild(lightStyles);

  // --- Tab content loading ---
  function loadTabContent(tab: PanelTab) {
    const content = getPanelContent(panel);
    if (!content) return;

    if (tab === 'versions') {
      loadVersions(content);
    } else if (tab === 'comments') {
      loadComments(content);
    } else if (tab === 'analytics') {
      renderAnalytics(content, config.projectSlug);
    }
  }

  async function loadVersions(container: HTMLElement) {
    container.innerHTML = '<p style="color: #6b7280; text-align: center; padding: 32px 0;">Loading versions...</p>';
    try {
      const data = await listVersions(config.projectSlug);
      cachedVersions = data.versions || [];
      renderVersionTimeline(container, cachedVersions, config.versionNumber);
    } catch {
      container.innerHTML = '<p style="color: #ef4444; text-align: center; padding: 32px 0;">Failed to load versions</p>';
    }
  }

  // --- Comment mode ---
  function enterCommentMode() {
    if (!config.canComment) return;
    // If user is not authenticated, prompt login instead
    if (!config.userId) {
      showLoginPrompt(shadowRoot);
      return;
    }
    if (commentModeActive) {
      exitCommentMode();
      return;
    }
    // Edit and comment modes are mutually exclusive
    if (editModeActive) exitEditMode();
    commentModeActive = true;

    // Swap the center-island annotate icon to X
    if (centerIslandEl) setCommentModeActive(centerIslandEl, true);

    startCommentMode(
      (anchor: CommentAnchor) => {
        // onSelect: show floating comment form next to the element
        // Keep comment mode active — user can place multiple comments

        showFloatingCommentForm(shadowRoot, {
          anchor,
          onSubmit: async (body, formAnchor) => {
            removeHighlight();
            try {
              await createComment(config.projectSlug, body, formAnchor, undefined, config.versionId || undefined);
              removeFloatingForm(shadowRoot);
              await reloadComments();
            } catch {
              removeFloatingForm(shadowRoot);
              showToast(shadowRoot, 'Failed to post comment. Please try again.');
            }
          },
          onCancel: () => {
            removeHighlight();
            removeFloatingForm(shadowRoot);
          },
        });
      },
      () => {
        // onCancel (Escape pressed): exit comment mode and clean up
        commentModeActive = false;
        clearCommentModeIndicator();
        removeFloatingForm(shadowRoot);
      },
    );
  }

  function exitCommentMode() {
    commentModeActive = false;
    stopCommentMode();
    clearCommentModeIndicator();
  }

  function clearCommentModeIndicator() {
    if (centerIslandEl) setCommentModeActive(centerIslandEl, false);
  }

  // --- Edit mode ---
  // Two sub-states inside edit mode:
  //   PICKING  — no element selected; hover highlights, click starts editing
  //   EDITING  — one element is contentEditable with a Save/Cancel toolbar
  // The mode persists across Save/Cancel; only clicking the header X (or
  // Escape while in PICKING) exits the mode entirely.
  let editModeActive = false;
  let editOriginalText = '';
  let editingElement: HTMLElement | null = null;

  function resetEditingElementStyles(el: HTMLElement): void {
    el.contentEditable = 'false';
    el.style.outline = '';
    el.style.outlineOffset = '';
    el.style.borderRadius = '';
  }

  /** End the EDITING sub-state; return to PICKING. */
  function finishEditing(restore: boolean): void {
    if (!editingElement) return;
    if (restore) editingElement.innerText = editOriginalText;
    resetEditingElementStyles(editingElement);
    removeEditToolbar(shadowRoot);
    editingElement = null;
    setEditingElement(null);
  }

  function enterEditMode() {
    if (!config.canEdit) return;
    if (!config.userId) {
      showLoginPrompt(shadowRoot);
      return;
    }
    if (commentModeActive) exitCommentMode();

    if (editModeActive) {
      exitEditMode();
      return;
    }
    editModeActive = true;
    if (rightIslandEl) setEditModeActive(rightIslandEl, true);

    startEditMode(
      (element: HTMLElement, fId: string) => {
        // onSelect: enter EDITING sub-state for this element
        editingElement = element;
        editOriginalText = element.innerText;
        setEditingElement(element);

        element.contentEditable = 'true';
        element.focus();
        element.style.outline = '2px solid #6366f1';
        element.style.outlineOffset = '2px';
        element.style.borderRadius = '4px';

        const rect = element.getBoundingClientRect();
        showEditToolbar(shadowRoot, rect, async () => {
          // Save — commit the edit and return to PICKING (mode stays on)
          const newText = element.innerText.trim();
          const unchanged = newText === editOriginalText;
          finishEditing(false);

          if (unchanged) return;

          showToast(shadowRoot, 'Saving edit...');
          try {
            const result = await applyTextEdit(
              config.projectSlug,
              fId,
              newText,
              config.versionId || '',
            );

            // Point future edits at the new version, without reloading the
            // page (the new text is already in the DOM from the user's input)
            if (result?.version?.id) {
              config.versionId = result.version.id;
              (window as any).__UNDRAFT__.versionId = result.version.id;
            }
            if (typeof result?.version?.number === 'number') {
              (config as any).versionNumber = result.version.number;
              (window as any).__UNDRAFT__.versionNumber = result.version.number;
            }
            // Invalidate cached versions so History picks up the new entry
            cachedVersions = [];
            const content = getPanelContent(panel);
            if (content && currentTab === 'versions') loadVersions(content);

            showToast(shadowRoot, 'Saved');
          } catch (err: any) {
            const msg = err?.message || 'Failed to save edit';
            showToast(shadowRoot, msg.includes('PLAN_LIMIT') ? 'Edit limit reached. Upgrade your plan.' : msg);
            element.innerText = editOriginalText;
          }
        }, () => {
          // Cancel — discard this edit, return to PICKING (mode stays on)
          finishEditing(true);
        });

        // Reposition toolbar on scroll
        const onScroll = () => {
          if (!editingElement) return;
          repositionToolbar(shadowRoot, editingElement.getBoundingClientRect());
        };
        window.addEventListener('scroll', onScroll, { passive: true });

        // Clean up scroll listener when toolbar is removed
        const observer = new MutationObserver(() => {
          if (!shadowRoot.querySelector('.undraft-edit-toolbar')) {
            window.removeEventListener('scroll', onScroll);
            observer.disconnect();
          }
        });
        observer.observe(shadowRoot, { childList: true });
      },
      () => {
        // Escape pressed: in EDITING it cancels the edit and stays in PICKING;
        // in PICKING it exits the mode entirely.
        if (editingElement) {
          finishEditing(true);
        } else {
          exitEditMode();
        }
      },
    );
  }

  function exitEditMode() {
    // Discard any in-progress edit (user didn't click Save)
    if (editingElement) finishEditing(true);
    editModeActive = false;
    if (rightIslandEl) setEditModeActive(rightIslandEl, false);
    stopEditMode();
  }

  function showToast(root: ShadowRoot, message: string) {
    const toast = document.createElement('div');
    toast.className = 'undraft-toast';
    toast.textContent = message;
    root.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  function showLoginPrompt(root: ShadowRoot) {
    // Remove existing prompt if any
    root.querySelector('.undraft-login-prompt')?.remove();

    const overlay = document.createElement('div');
    overlay.className = 'undraft-login-prompt';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.4);';

    const card = document.createElement('div');
    card.style.cssText = 'background:#fff;border-radius:12px;padding:24px;max-width:340px;width:90%;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,0.12);';

    const title = document.createElement('h3');
    title.style.cssText = 'margin:0 0 8px;font-size:16px;font-weight:600;color:#111827;';
    title.textContent = 'Sign in to comment';

    const desc = document.createElement('p');
    desc.style.cssText = 'margin:0 0 20px;font-size:14px;color:#6b7280;line-height:1.4;';
    desc.textContent = 'You need to sign in with Google to leave comments on this project.';

    const signInBtn = document.createElement('a');
    signInBtn.href = `${config.apiUrl}/auth/google?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    signInBtn.style.cssText = 'display:inline-block;padding:10px 24px;background:#6366f1;color:#fff;border-radius:8px;text-decoration:none;font-weight:500;font-size:14px;';
    signInBtn.textContent = 'Sign in with Google';

    const cancelBtn = document.createElement('button');
    cancelBtn.style.cssText = 'display:block;margin:12px auto 0;padding:6px 16px;background:none;border:none;color:#6b7280;cursor:pointer;font-size:13px;';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', () => overlay.remove());

    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });

    card.appendChild(title);
    card.appendChild(desc);
    card.appendChild(signInBtn);
    card.appendChild(cancelBtn);
    overlay.appendChild(card);
    root.appendChild(overlay);
  }

  function getCommentsForVersion(comments: CommentItem[], versionId: string): CommentItem[] {
    return comments.filter((comment) => {
      if (comment.versionId !== versionId) return false;
      if (!comment.parentId) return true;
      const parent = comments.find((candidate) => candidate.id === comment.parentId);
      return parent?.versionId === versionId;
    });
  }

  function renderCommentVersionTabs(container: HTMLElement): void {
    if (cachedVersions.length === 0) return;

    const tabsWrap = document.createElement('div');
    tabsWrap.style.cssText = 'display:flex;gap:6px;overflow-x:auto;padding-bottom:10px;margin-bottom:10px;border-bottom:1px solid #e5e7eb;';

    const versionsDesc = [...cachedVersions].sort((a, b) => b.number - a.number);
    for (const version of versionsDesc) {
      const tabBtn = document.createElement('button');
      const isActive = version.id === activeCommentVersionId;
      tabBtn.style.cssText = `
        border: 1px solid ${isActive ? '#6366f1' : '#d1d5db'};
        background: ${isActive ? '#eef2ff' : '#ffffff'};
        color: ${isActive ? '#4f46e5' : '#6b7280'};
        border-radius: 999px;
        font-size: 11px;
        font-weight: 600;
        padding: 5px 10px;
        cursor: pointer;
        white-space: nowrap;
      `;
      tabBtn.textContent = `v${version.number}`;
      tabBtn.addEventListener('click', () => {
        activeCommentVersionId = version.id;
        loadComments(container);
      });
      tabsWrap.appendChild(tabBtn);
    }

    container.appendChild(tabsWrap);
  }

  // --- Comments loading with all 4 callbacks wired ---
  async function loadComments(container: HTMLElement) {
    container.innerHTML = '<p style="color: #6b7280; text-align: center; padding: 32px 0;">Loading comments...</p>';
    try {
      if (cachedVersions.length === 0) {
        const versionData = await listVersions(config.projectSlug);
        cachedVersions = versionData.versions || [];
      }
      if (!activeCommentVersionId) {
        activeCommentVersionId = config.versionId || cachedVersions[0]?.id || '';
      }

      const data = await listComments(config.projectSlug);
      cachedComments = data.comments || [];
      const visibleComments = activeCommentVersionId
        ? getCommentsForVersion(cachedComments, activeCommentVersionId)
        : cachedComments;

      container.innerHTML = '';
      renderCommentVersionTabs(container);
      // Build pin number map: unresolved, top-level, with anchors (same logic as refreshPins)
      const pinNumbers = new Map<string, number>();
      let pinIndex = 1;
      for (const c of visibleComments) {
        if (!c.parentId && !c.resolved && c.anchor) {
          pinNumbers.set(c.id, pinIndex++);
        }
      }

      renderCommentList(
        container,
        visibleComments,
        // onReply: insert inline reply form below thread
        (parentId: string) => {
          const threadEl = container.querySelector(`[data-comment-id="${parentId}"]`);
          if (!threadEl) return;

          // Remove any existing inline reply form
          const existingForm = threadEl.querySelector('.undraft-inline-reply');
          if (existingForm) { existingForm.remove(); return; }

          const replyForm = document.createElement('div');
          replyForm.className = 'undraft-inline-reply';
          replyForm.style.cssText = 'margin-top: 8px; margin-left: 24px; padding-left: 12px; border-left: 2px solid #e5e7eb;';

          const textarea = document.createElement('textarea');
          textarea.style.cssText = `
            width: 100%; min-height: 60px; padding: 8px 12px;
            border: 1px solid #d1d5db; border-radius: 6px;
            font-size: 13px; font-family: inherit; resize: vertical;
            outline: none; transition: border-color 0.15s;
          `;
          textarea.placeholder = 'Reply...';
          textarea.addEventListener('focus', () => { textarea.style.borderColor = '#6366f1'; });
          textarea.addEventListener('blur', () => { textarea.style.borderColor = '#d1d5db'; });

          const buttons = document.createElement('div');
          buttons.style.cssText = 'display: flex; justify-content: flex-end; gap: 8px; margin-top: 6px;';

          const cancelBtn = document.createElement('button');
          cancelBtn.style.cssText = 'padding: 4px 10px; border-radius: 6px; font-size: 12px; border: 1px solid #d1d5db; background: white; cursor: pointer; color: #6b7280;';
          cancelBtn.textContent = 'Cancel';
          cancelBtn.addEventListener('click', () => replyForm.remove());

          const submitBtn = document.createElement('button');
          submitBtn.style.cssText = 'padding: 4px 10px; border-radius: 6px; font-size: 12px; border: none; background: #6366f1; color: white; cursor: pointer; font-weight: 500;';
          submitBtn.textContent = 'Reply';
          submitBtn.addEventListener('click', async () => {
            const body = textarea.value.trim();
            if (!body) return;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Sending...';
            try {
              await createComment(config.projectSlug, body, undefined, parentId, activeCommentVersionId || config.versionId || undefined);
              await reloadComments();
            } catch {
              submitBtn.textContent = 'Reply';
              submitBtn.disabled = false;
              const err = document.createElement('p');
              err.style.cssText = 'color: #ef4444; font-size: 12px; margin-top: 4px;';
              err.textContent = 'Failed to post reply. Try again.';
              replyForm.appendChild(err);
            }
          });

          buttons.appendChild(cancelBtn);
          buttons.appendChild(submitBtn);
          replyForm.appendChild(textarea);
          replyForm.appendChild(buttons);
          threadEl.appendChild(replyForm);
          setTimeout(() => textarea.focus(), 50);
        },
        // onResolve: resolve comment, reload
        async (commentId: string) => {
          try {
            await resolveComment(config.projectSlug, commentId);
            await reloadComments();
          } catch {
            const threadEl = container.querySelector(`[data-comment-id="${commentId}"]`);
            if (threadEl) {
              const err = document.createElement('p');
              err.style.cssText = 'color: #ef4444; font-size: 12px; padding: 4px 0;';
              err.textContent = 'Failed to resolve. Try again.';
              threadEl.appendChild(err);
              setTimeout(() => err.remove(), 3000);
            }
          }
        },
        // onCommentClick: navigate to the comment's state/slide, then scroll to anchor
        (comment: CommentItem) => {
          if (!comment.anchor) return;
          navigateToComment(comment.anchor as CommentAnchor);
        },
        // onAddComment: only when user can comment
        (config.canComment && activeCommentVersionId === (config.versionId || activeCommentVersionId)) ? () => enterCommentMode() : undefined,
        // viewOnly: authenticated but not allowed to comment
        (!config.canComment || activeCommentVersionId !== (config.versionId || activeCommentVersionId)) && !!config.userId,
        // pinNumbers: map of commentId -> pin number for side panel badges
        pinNumbers,
      );
      refreshPins();
    } catch {
      container.innerHTML = '<p style="color: #ef4444; text-align: center; padding: 32px 0;">Failed to load comments</p>';
    }
  }

  async function reloadComments() {
    const content = getPanelContent(panel);
    if (content) await loadComments(content);
  }

  // --- Comment pins ---
  function refreshPins() {
    // Filter: unresolved, top-level, with anchors
    const pins: CommentPin[] = cachedComments
      .filter((c) => !c.parentId && !c.resolved && c.anchor && (!config.versionId || c.versionId === config.versionId))
      .map((c, i) => ({
        commentId: c.id,
        number: i + 1,
        anchor: c.anchor!,
      }));

    renderCommentPins(shadowRoot, pins, (commentId) => {
      // Open comments panel and scroll to thread
      activateTab(panel, 'comments');
      currentTab = 'comments';
      togglePanel(panel, true);

      const content = getPanelContent(panel);
      if (!content) return;

      // Try to find and scroll to the thread after loading
      const threadEl = content.querySelector(`[data-comment-id="${commentId}"]`);
      if (threadEl) {
        threadEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        // Comments might not be loaded yet, reload and then scroll
        loadComments(content).then(() => {
          const el = content.querySelector(`[data-comment-id="${commentId}"]`);
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      }
    });
  }

  // Pin position updates: rAF for scroll (60fps), debounced for resize (layout changes)
  let pinRafId: number | null = null;
  function onScrollUpdatePins() {
    if (pinRafId !== null) return;
    pinRafId = requestAnimationFrame(() => {
      pinRafId = null;
      updatePinPositions();
    });
  }

  let pinResizeTimer: ReturnType<typeof setTimeout> | null = null;
  function onResizeRefreshPins() {
    if (pinResizeTimer) clearTimeout(pinResizeTimer);
    pinResizeTimer = setTimeout(() => refreshPins(), 200);
  }

  window.addEventListener('scroll', onScrollUpdatePins, { passive: true });
  window.addEventListener('resize', onResizeRefreshPins, { passive: true });

  // --- SPA state change detection ---
  // Immediately hide/show pins based on visibility, then debounce full rebuild
  let stateChangeTimer: ReturnType<typeof setTimeout> | null = null;
  function onStateChange() {
    updatePinPositions(); // instant: hides pins for elements no longer visible
    if (stateChangeTimer) clearTimeout(stateChangeTimer);
    stateChangeTimer = setTimeout(() => refreshPins(), 150);
  }

  // Hash-based routing (e.g. #slide-3)
  window.addEventListener('hashchange', onStateChange);
  // History API navigation (back/forward)
  window.addEventListener('popstate', onStateChange);

  // Intercept pushState/replaceState — many SPAs use these without triggering popstate
  const origPushState = history.pushState.bind(history);
  const origReplaceState = history.replaceState.bind(history);
  history.pushState = function (...args) {
    origPushState(...args);
    onStateChange();
  };
  history.replaceState = function (...args) {
    origReplaceState(...args);
    onStateChange();
  };

  // --- Preload comments for pins on init ---
  listComments(config.projectSlug, config.versionId || undefined).then((data) => {
    cachedComments = data.comments || [];
    refreshPins();

    // Watch for DOM changes (slides being shown/hidden, SPA content rendering)
    // Keep observing indefinitely to catch state transitions in multi-slide SPAs
    let mutationTimer: ReturnType<typeof setTimeout> | null = null;
    const observer = new MutationObserver(() => {
      updatePinPositions(); // instant: hides pins for elements no longer visible
      if (mutationTimer) clearTimeout(mutationTimer);
      mutationTimer = setTimeout(() => refreshPins(), 300);
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
  }).catch(() => {
    // silently fail - pins just won't show
  });

  // --- Tour actions (used by guided tour to open/close features) ---
  const tourActions: TourActions = {
    showPanel: (tab) => {
      activateTab(panel, tab);
      currentTab = tab;
      loadTabContent(tab);
      togglePanel(panel, true);
    },
    hidePanel: () => {
      togglePanel(panel, false);
    },
    showUploadModal: () => {
      showUploadModal(shadowRoot, config.projectSlug);
    },
    hideUploadModal: () => {
      shadowRoot.querySelector('.undraft-upload-backdrop')?.remove();
    },
    showShareModal: () => {
      showShareModal(shadowRoot, config.projectSlug);
    },
    hideShareModal: () => {
      shadowRoot.querySelector('.undraft-share-backdrop')?.remove();
    },
  };

  // --- UI setup ---
  function handleIslandAction(action: HeaderAction) {
    if (action === 'upload') {
      showUploadModal(shadowRoot, config.projectSlug);
    } else if (action === 'comments') {
      activateTab(panel, 'comments');
      currentTab = 'comments';
      loadTabContent('comments');
      togglePanel(panel, true);
    } else if (action === 'history') {
      activateTab(panel, 'versions');
      currentTab = 'versions';
      loadTabContent('versions');
      togglePanel(panel, true);
    } else if (action === 'analytics') {
      activateTab(panel, 'analytics');
      currentTab = 'analytics';
      loadTabContent('analytics');
      togglePanel(panel, true);
    } else if (action === 'share') {
      showShareModal(shadowRoot, config.projectSlug);
    } else if (action === 'help') {
      replayTour(shadowRoot, tourActions);
    } else if (action === 'download') {
      const vNum = config.versionNumber || 1;
      const url = `${config.apiUrl}/projects/${config.projectSlug}/versions/${vNum}/download`;
      const a = document.createElement('a');
      a.href = url;
      a.download = '';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } else if (action === 'edit') {
      enterEditMode();
    } else if (action === 'annotate') {
      enterCommentMode();
    }
  }

  if (config.isOwner) {
    // Owner experience: three floating islands (left / center mode-toggles / right actions) + panel
    const { leftIsland, centerIsland, rightIsland } = createOwnerIslands(config, {
      onAction: handleIslandAction,
    });
    rightIslandEl = rightIsland;
    centerIslandEl = centerIsland;

    shadowRoot.appendChild(leftIsland);
    if (centerIsland) shadowRoot.appendChild(centerIsland);
    shadowRoot.appendChild(rightIsland);
    shadowRoot.appendChild(panel);

    // Push SPA content below the island zone
    const existingOwnerPadding = parseInt(getComputedStyle(document.body).paddingTop, 10) || 0;
    document.body.style.setProperty('padding-top', `${existingOwnerPadding + 48}px`, 'important');

    // Auto-trigger guided tour on first visit
    initTour(shadowRoot, tourActions);
  } else {
    // Visitor experience: islands (center island conditional on permissions) + panel
    const { leftIsland, centerIsland, rightIsland } = createVisitorIslands(config, {
      onAction: (action) => {
        if (action === 'comments') {
          activateTab(panel, 'comments');
          currentTab = 'comments';
          loadTabContent('comments');
          togglePanel(panel, true);
        } else if (action === 'upload') {
          showUploadModal(shadowRoot, config.projectSlug);
        } else if (action === 'history') {
          activateTab(panel, 'versions');
          currentTab = 'versions';
          loadTabContent('versions');
          togglePanel(panel, true);
        } else if (action === 'edit') {
          enterEditMode();
        } else if (action === 'annotate') {
          enterCommentMode();
        } else if (action === 'download') {
          const vNum = config.versionNumber || 1;
          const url = `${config.apiUrl}/projects/${config.projectSlug}/versions/${vNum}/download`;
          const a = document.createElement('a');
          a.href = url;
          a.download = '';
          document.body.appendChild(a);
          a.click();
          a.remove();
        }
      },
    });
    rightIslandEl = rightIsland;
    centerIslandEl = centerIsland;

    shadowRoot.appendChild(leftIsland);
    if (centerIsland) shadowRoot.appendChild(centerIsland);
    shadowRoot.appendChild(rightIsland);
    shadowRoot.appendChild(panel);

    // Push SPA content below the island zone
    const existingVisitorPadding = parseInt(getComputedStyle(document.body).paddingTop, 10) || 0;
    document.body.style.setProperty('padding-top', `${existingVisitorPadding + 48}px`, 'important');
  }

  // Restore panel state
  try {
    const wasOpen = localStorage.getItem('undraft-panel-open');
    if (wasOpen === 'true') {
      togglePanel(panel, true);
      loadTabContent(currentTab);
    }
  } catch {
    // localStorage not available
  }

  // Keyboard shortcut: Ctrl/Cmd + .
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === '.') {
      e.preventDefault();
      const isNowOpen = togglePanel(panel);
      if (isNowOpen) loadTabContent(currentTab);
    }
  });

  // Start analytics collection
  const analytics = new AnalyticsCollector();
  analytics.start();
}

// Auto-init on load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
