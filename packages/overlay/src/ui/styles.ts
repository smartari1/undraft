export const OVERLAY_STYLES = `
  :host {
    all: initial;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    color: #1a1a2e;
    line-height: 1.5;
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  .undraft-fab {
    position: fixed;
    bottom: 24px;
    right: 24px;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: #6366f1;
    color: white;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 12px rgba(99, 102, 241, 0.4);
    transition: transform 0.2s, box-shadow 0.2s;
    z-index: 99999;
  }

  .undraft-fab:hover {
    transform: scale(1.1);
    box-shadow: 0 6px 16px rgba(99, 102, 241, 0.5);
  }

  .undraft-fab svg {
    width: 24px;
    height: 24px;
  }

  .undraft-fab-badge {
    position: absolute;
    top: -4px;
    right: -4px;
    background: #ef4444;
    color: white;
    font-size: 10px;
    font-weight: 700;
    min-width: 18px;
    height: 18px;
    border-radius: 9px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 4px;
  }

  .undraft-panel {
    position: fixed;
    top: 0;
    right: 0;
    width: 380px;
    height: 100vh;
    background: white;
    box-shadow: -4px 0 24px rgba(0, 0, 0, 0.12);
    z-index: 99998;
    display: flex;
    flex-direction: column;
    transform: translateX(100%);
    transition: transform 0.3s ease;
  }

  .undraft-panel.open {
    transform: translateX(0);
  }

  .undraft-panel-header {
    padding: 16px 20px;
    border-bottom: 1px solid #e5e7eb;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .undraft-panel-title {
    font-size: 16px;
    font-weight: 600;
    color: #1a1a2e;
  }

  .undraft-panel-close {
    width: 32px;
    height: 32px;
    border-radius: 8px;
    border: none;
    background: transparent;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #6b7280;
  }

  .undraft-panel-close:hover {
    background: #f3f4f6;
  }

  .undraft-tabs {
    display: flex;
    border-bottom: 1px solid #e5e7eb;
    padding: 0 20px;
  }

  .undraft-tab {
    padding: 10px 16px;
    border: none;
    background: transparent;
    cursor: pointer;
    font-size: 13px;
    font-weight: 500;
    color: #6b7280;
    border-bottom: 2px solid transparent;
    transition: color 0.2s, border-color 0.2s;
  }

  .undraft-tab.active {
    color: #6366f1;
    border-bottom-color: #6366f1;
  }

  .undraft-tab:hover {
    color: #4f46e5;
  }

  .undraft-panel-content {
    flex: 1;
    overflow-y: auto;
    padding: 16px 20px;
  }

  /* Floating Islands */
  .undraft-island {
    position: fixed;
    top: 8px;
    height: 40px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 12px;
    background: rgba(255, 255, 255, 0.82);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 1px solid rgba(255, 255, 255, 0.45);
    border-radius: 9999px;
    box-shadow: 0 2px 16px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0, 0, 0, 0.04);
    z-index: 99999;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  }

  .undraft-island-left {
    left: 16px;
  }

  .undraft-island-right {
    right: 16px;
  }

  .undraft-island-center {
    left: 50%;
    transform: translateX(-50%);
  }

  .undraft-header-logo {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 8px;
    cursor: pointer;
    flex-shrink: 0;
    text-decoration: none;
  }

  .undraft-header-logo:hover {
    background: rgba(0, 0, 0, 0.06);
  }

  .undraft-header-divider {
    width: 1px;
    height: 18px;
    background: rgba(0, 0, 0, 0.12);
    flex-shrink: 0;
  }

  .undraft-header-name-wrapper {
    display: flex;
    align-items: center;
    min-width: 0;
  }

  .undraft-header-name {
    font-size: 13px;
    font-weight: 600;
    color: #1f2937;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
    padding: 2px 6px;
    border-radius: 4px;
    border: 1px solid transparent;
    transition: border-color 0.15s, background 0.15s;
  }

  .undraft-header-name:hover {
    background: rgba(0, 0, 0, 0.06);
    border-color: rgba(0, 0, 0, 0.08);
  }

  .undraft-header-name-readonly {
    cursor: default;
  }

  .undraft-header-name-readonly:hover {
    background: transparent;
    border-color: transparent;
  }

  .undraft-header-name-input {
    font-size: 13px;
    font-weight: 600;
    color: #1f2937;
    padding: 2px 6px;
    border-radius: 4px;
    border: 1px solid #6366f1;
    outline: none;
    background: white;
    font-family: inherit;
    min-width: 120px;
    max-width: 240px;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
  }

  .undraft-island-right .undraft-header-btn,
  .undraft-island-center .undraft-header-btn {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    border: none;
    background: transparent;
    cursor: pointer;
    color: #6b7280;
    transition: background 0.15s, color 0.15s;
  }

  .undraft-island-right .undraft-header-btn:hover,
  .undraft-island-center .undraft-header-btn:hover {
    background: rgba(0, 0, 0, 0.06);
    color: #1f2937;
  }

  .undraft-island-right .undraft-header-btn.active,
  .undraft-island-center .undraft-header-btn.active {
    background: rgba(99, 102, 241, 0.12);
    color: #6366f1;
  }

  .undraft-header-badge {
    position: absolute;
    top: 2px;
    right: 2px;
    background: #ef4444;
    color: white;
    font-size: 9px;
    font-weight: 700;
    min-width: 14px;
    height: 14px;
    border-radius: 7px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 3px;
  }

  /* Panel adjustments when header is present */
  .undraft-panel.has-header {
    top: 48px;
    height: calc(100vh - 48px);
  }

  /* Upload modal */
  .undraft-upload-backdrop {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.5);
    z-index: 100000;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .undraft-upload-modal {
    background: white;
    border-radius: 12px;
    padding: 24px;
    width: 440px;
    max-width: 90vw;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
  }

  .undraft-upload-title {
    font-size: 16px;
    font-weight: 600;
    color: #1f2937;
    margin-bottom: 16px;
  }

  .undraft-upload-dropzone {
    border: 2px dashed #d1d5db;
    border-radius: 8px;
    padding: 32px;
    text-align: center;
    cursor: pointer;
    transition: border-color 0.2s, background 0.2s;
  }

  .undraft-upload-dropzone:hover,
  .undraft-upload-dropzone.dragover {
    border-color: #6366f1;
    background: #eef2ff;
  }

  .undraft-upload-dropzone p {
    font-size: 13px;
    color: #6b7280;
    margin-top: 8px;
  }

  .undraft-upload-dropzone .icon {
    color: #9ca3af;
  }

  .undraft-upload-progress {
    margin-top: 16px;
    font-size: 13px;
    color: #6b7280;
    text-align: center;
  }

  .undraft-upload-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 16px;
  }

  .undraft-btn {
    padding: 8px 16px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    border: 1px solid #d1d5db;
    background: white;
    color: #374151;
    transition: background 0.15s;
  }

  .undraft-btn:hover {
    background: #f9fafb;
  }

  .undraft-btn-primary {
    background: #6366f1;
    color: white;
    border-color: #6366f1;
  }

  .undraft-btn-primary:hover {
    background: #4f46e5;
  }

  .undraft-btn-primary:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  /* Analytics panel */
  .undraft-analytics-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-bottom: 20px;
  }

  .undraft-stat-card {
    background: #f9fafb;
    border-radius: 8px;
    padding: 12px;
  }

  .undraft-stat-label {
    font-size: 11px;
    font-weight: 500;
    color: #6b7280;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .undraft-stat-value {
    font-size: 24px;
    font-weight: 700;
    color: #1f2937;
    margin-top: 4px;
  }

  .undraft-section-title {
    font-size: 12px;
    font-weight: 600;
    color: #6b7280;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 8px;
  }

  /* Share modal */
  .undraft-share-backdrop {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.4);
    z-index: 100000;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .undraft-share-modal {
    background: white;
    border-radius: 12px;
    width: 440px;
    max-width: 90vw;
    max-height: 80vh;
    overflow-y: auto;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
  }

  .undraft-share-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    border-bottom: 1px solid #e5e7eb;
  }

  .undraft-share-title {
    font-size: 16px;
    font-weight: 600;
    color: #1f2937;
  }

  .undraft-share-close {
    width: 28px;
    height: 28px;
    border-radius: 6px;
    border: none;
    background: transparent;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #6b7280;
  }

  .undraft-share-close:hover {
    background: #f3f4f6;
  }

  .undraft-share-content {
    padding: 16px 20px 20px;
  }

  .undraft-share-link-section {
    display: flex;
    gap: 8px;
    margin-bottom: 20px;
  }

  .undraft-share-link-input {
    flex: 1;
    padding: 8px 12px;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    font-size: 13px;
    color: #374151;
    background: #f9fafb;
    outline: none;
    min-width: 0;
  }

  .undraft-share-copy-btn {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    border-radius: 8px;
    border: 1px solid #d1d5db;
    background: white;
    cursor: pointer;
    font-size: 13px;
    color: #374151;
    white-space: nowrap;
    transition: background 0.15s;
  }

  .undraft-share-copy-btn:hover {
    background: #f3f4f6;
  }

  .undraft-share-section {
    margin-bottom: 16px;
  }

  .undraft-share-section-label {
    font-size: 12px;
    font-weight: 600;
    color: #6b7280;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 8px;
  }

  .undraft-share-vis-options {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .undraft-share-vis-option {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid #e5e7eb;
    background: white;
    cursor: pointer;
    text-align: left;
    width: 100%;
    transition: border-color 0.15s, background 0.15s;
    font-family: inherit;
  }

  .undraft-share-vis-option:hover {
    border-color: #c7d2fe;
    background: #fafafe;
  }

  .undraft-share-vis-option.active {
    border-color: #6366f1;
    background: #eef2ff;
    cursor: default;
  }

  .undraft-share-vis-icon {
    color: #6b7280;
    flex-shrink: 0;
  }

  .undraft-share-vis-option.active .undraft-share-vis-icon {
    color: #6366f1;
  }

  .undraft-share-vis-label {
    font-size: 13px;
    font-weight: 500;
    color: #1f2937;
  }

  .undraft-share-vis-desc {
    font-size: 12px;
    color: #6b7280;
    margin-top: 1px;
  }

  .undraft-share-email-form {
    display: flex;
    gap: 8px;
    margin-bottom: 10px;
  }

  .undraft-share-email-input {
    flex: 1;
    padding: 8px 12px;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    font-size: 13px;
    outline: none;
    transition: border-color 0.15s;
  }

  .undraft-share-email-input:focus {
    border-color: #6366f1;
  }

  .undraft-share-add-btn {
    padding: 8px 16px;
    border-radius: 8px;
    border: none;
    background: #6366f1;
    color: white;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.15s;
  }

  .undraft-share-add-btn:hover {
    background: #4f46e5;
  }

  .undraft-share-add-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .undraft-share-email-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .undraft-share-email-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 10px;
    border-radius: 6px;
    background: #f9fafb;
  }

  .undraft-share-email-text {
    font-size: 13px;
    color: #374151;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  .undraft-share-email-remove {
    width: 24px;
    height: 24px;
    border-radius: 4px;
    border: none;
    background: transparent;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #9ca3af;
    flex-shrink: 0;
    transition: color 0.15s, background 0.15s;
  }

  .undraft-share-email-remove:hover {
    color: #ef4444;
    background: #fef2f2;
  }

  .undraft-share-role-select {
    padding: 4px 8px;
    border-radius: 6px;
    border: 1px solid #e5e7eb;
    font-size: 12px;
    color: #374151;
    background: white;
    cursor: pointer;
    outline: none;
    transition: border-color 0.15s;
    flex-shrink: 0;
  }

  .undraft-share-role-select:focus {
    border-color: #6366f1;
  }

  .undraft-toast {
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%);
    background: #1f2937;
    color: white;
    padding: 8px 16px;
    border-radius: 8px;
    font-size: 13px;
    z-index: 100002;
    animation: undraft-toast-in 0.2s ease;
  }

  @keyframes undraft-toast-in {
    from { opacity: 0; transform: translateX(-50%) translateY(8px); }
    to { opacity: 1; transform: translateX(-50%) translateY(0); }
  }

  .undraft-add-comment-btn {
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
  }

  .undraft-add-comment-btn:hover {
    border-color: #6366f1;
    background: #eef2ff;
  }

  /* Floating comment form */
  .undraft-floating-backdrop {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 100000;
  }

  .undraft-floating-form {
    position: fixed;
    width: 300px;
    background: white;
    border-radius: 12px;
    padding: 12px;
    box-shadow: 0 8px 30px rgba(0, 0, 0, 0.12), 0 2px 8px rgba(0, 0, 0, 0.08);
    z-index: 100001;
    border: 1px solid #e5e7eb;
    animation: undraft-float-in 0.15s ease-out;
  }

  @keyframes undraft-float-in {
    from { opacity: 0; transform: translateY(4px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .undraft-floating-snippet {
    font-size: 12px;
    color: #6b7280;
    padding: 6px 8px;
    background: #f9fafb;
    border-radius: 6px;
    margin-bottom: 8px;
    border-left: 3px solid #6366f1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .undraft-floating-textarea {
    width: 100%;
    min-height: 72px;
    padding: 8px 10px;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    font-size: 13px;
    font-family: inherit;
    resize: vertical;
    outline: none;
    transition: border-color 0.15s, box-shadow 0.15s;
  }

  .undraft-floating-textarea:focus {
    border-color: #6366f1;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
  }

  .undraft-floating-buttons {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 8px;
  }

  .undraft-floating-cancel {
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 13px;
    border: 1px solid #d1d5db;
    background: white;
    cursor: pointer;
    color: #6b7280;
    transition: background 0.15s;
  }

  .undraft-floating-cancel:hover {
    background: #f9fafb;
  }

  .undraft-floating-submit {
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 13px;
    border: none;
    background: #6366f1;
    color: white;
    cursor: pointer;
    font-weight: 500;
    transition: background 0.15s;
  }

  .undraft-floating-submit:hover {
    background: #4f46e5;
  }

  .undraft-floating-submit:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  /* --- Mobile overflow menu --- */

  .undraft-header-more-btn {
    display: none;
  }

  .undraft-header-menu {
    display: none;
    position: fixed;
    top: 52px;
    right: 16px;
    background: rgba(255, 255, 255, 0.92);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border-radius: 12px;
    box-shadow: 0 8px 30px rgba(0, 0, 0, 0.12);
    border: 1px solid rgba(255, 255, 255, 0.45);
    padding: 4px;
    min-width: 180px;
    z-index: 100000;
  }

  .undraft-header-menu.open {
    display: flex;
    flex-direction: column;
  }

  .undraft-header-menu-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border: none;
    background: transparent;
    cursor: pointer;
    color: #374151;
    font-size: 14px;
    font-family: inherit;
    border-radius: 6px;
    white-space: nowrap;
    transition: background 0.15s;
  }

  .undraft-header-menu-item:hover {
    background: rgba(0, 0, 0, 0.06);
  }

  .undraft-header-menu-item svg {
    flex-shrink: 0;
    color: #6b7280;
  }

  /* --- Mobile responsive islands --- */

  @media (max-width: 768px) {
    .undraft-island-left .undraft-header-logo,
    .undraft-island-left .undraft-header-divider {
      display: none;
    }

    .undraft-island-right > .undraft-header-btn:not(.undraft-header-more-btn) {
      display: none;
    }

    .undraft-header-more-btn {
      display: flex;
    }

    .undraft-island-right {
      padding: 0 4px;
    }

    .undraft-island-left {
      padding: 0 10px;
    }

    /* Cap the project name so it ellipsizes instead of pushing the other
       islands off-screen. Clicking still opens the edit input (which reveals
       the full name). */
    .undraft-island-left .undraft-header-name {
      max-width: 180px;
    }
  }

  /* Narrow phones — keep the center island (edit + annotate) visible.
     Shrink the project name aggressively so all three islands fit. Clicking
     the name still opens the edit input, which temporarily overlays the
     center island (see .editing-name below). */
  @media (max-width: 480px) {
    .undraft-island-left .undraft-header-name {
      max-width: 90px;
    }

    .undraft-island-center {
      padding: 0 6px;
      gap: 4px;
    }
  }

  /* While the project name is being edited, lift the left island above the
     other islands and let the input expand close to full viewport width so
     the user can see and edit the full name. */
  @media (max-width: 768px) {
    .undraft-island-left.editing-name {
      z-index: 100001;
    }

    .undraft-island-left.editing-name .undraft-header-name-input {
      max-width: calc(100vw - 40px);
    }
  }
`;
