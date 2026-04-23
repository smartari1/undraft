import { getProject, updateProject } from '../lib/api.js';

type ProjectSettings = Record<string, unknown>;

const GLOBE_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
const LOCK_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
const COPY_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
const X_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

function normalizeEmails(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    if (typeof item === 'string') return item.toLowerCase();
    if (item && typeof item === 'object' && typeof item.email === 'string') {
      return item.email.toLowerCase();
    }
    return null;
  }).filter((e): e is string => e !== null);
}

export function showShareModal(shadowRoot: ShadowRoot, slug: string): void {
  const existing = shadowRoot.querySelector('.undraft-share-backdrop');
  if (existing) { existing.remove(); return; }

  const backdrop = document.createElement('div');
  backdrop.className = 'undraft-share-backdrop';
  backdrop.addEventListener('mousedown', (e) => {
    if (e.target === backdrop) backdrop.remove();
  });

  const modal = document.createElement('div');
  modal.className = 'undraft-share-modal';

  const header = document.createElement('div');
  header.className = 'undraft-share-header';
  const title = document.createElement('h3');
  title.className = 'undraft-share-title';
  title.textContent = 'Share project';
  const closeBtn = document.createElement('button');
  closeBtn.className = 'undraft-share-close';
  closeBtn.innerHTML = X_ICON;
  closeBtn.addEventListener('click', () => backdrop.remove());
  header.appendChild(title);
  header.appendChild(closeBtn);
  modal.appendChild(header);

  const content = document.createElement('div');
  content.className = 'undraft-share-content';
  content.innerHTML = '<p style="color: #6b7280; text-align: center; padding: 24px 0;">Loading...</p>';
  modal.appendChild(content);

  backdrop.appendChild(modal);
  shadowRoot.appendChild(backdrop);

  loadShareContent(content, shadowRoot, slug);
}

async function loadShareContent(container: HTMLElement, shadowRoot: ShadowRoot, slug: string) {
  try {
    const data = await getProject(slug);
    const project = data.project;
    const emails = normalizeEmails(project.allowedEmails);
    const settings = (project.settings || {}) as ProjectSettings;
    renderShareContent(container, shadowRoot, slug, project.visibility || 'public', emails, settings);
  } catch {
    container.innerHTML = '<p style="color: #ef4444; text-align: center; padding: 24px 0;">Failed to load sharing settings</p>';
  }
}

function renderShareContent(
  container: HTMLElement,
  shadowRoot: ShadowRoot,
  slug: string,
  visibility: string,
  allowedEmails: string[],
  settings: ProjectSettings = {},
) {
  container.innerHTML = '';

  const publicRole = settings.publicRole === 'viewer' ? 'viewer' : settings.publicRole === 'editor' ? 'editor' : 'commenter';
  const restrictedRole = settings.restrictedRole === 'viewer' ? 'viewer' : settings.restrictedRole === 'editor' ? 'editor' : 'commenter';

  // --- Copy link ---
  const linkSection = document.createElement('div');
  linkSection.className = 'undraft-share-link-section';

  const linkInput = document.createElement('input');
  linkInput.className = 'undraft-share-link-input';
  linkInput.type = 'text';
  linkInput.readOnly = true;
  linkInput.value = `${window.location.origin}/project/${slug}/`;

  const copyBtn = document.createElement('button');
  copyBtn.className = 'undraft-share-copy-btn';
  copyBtn.innerHTML = `${COPY_ICON} Copy`;
  copyBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(linkInput.value).then(() => {
      copyBtn.innerHTML = `${COPY_ICON} Copied!`;
      setTimeout(() => { copyBtn.innerHTML = `${COPY_ICON} Copy`; }, 1500);
    }).catch(() => { linkInput.select(); });
  });

  linkSection.appendChild(linkInput);
  linkSection.appendChild(copyBtn);
  container.appendChild(linkSection);

  // --- Access options ---
  const visSection = document.createElement('div');
  visSection.className = 'undraft-share-section';

  const visLabel = document.createElement('div');
  visLabel.className = 'undraft-share-section-label';
  visLabel.textContent = 'Access';

  const visOptions = document.createElement('div');
  visOptions.className = 'undraft-share-vis-options';

  // Public option
  const publicActive = visibility === 'public';
  const publicDescText = publicRole === 'editor'
    ? 'Anyone who has the link can edit'
    : publicRole === 'commenter'
    ? 'Anyone who has the link can comment'
    : 'Anyone who has the link can view';

  const publicOpt = document.createElement('button');
  publicOpt.className = `undraft-share-vis-option${publicActive ? ' active' : ''}`;

  const publicIconEl = document.createElement('div');
  publicIconEl.className = 'undraft-share-vis-icon';
  publicIconEl.innerHTML = GLOBE_ICON;

  const publicTextEl = document.createElement('div');
  publicTextEl.className = 'undraft-share-vis-text';
  publicTextEl.style.flex = '1';
  publicTextEl.style.minWidth = '0';
  publicTextEl.innerHTML = `
    <div class="undraft-share-vis-label">Anyone with the link</div>
    <div class="undraft-share-vis-desc">${publicDescText}</div>
  `;

  publicOpt.appendChild(publicIconEl);
  publicOpt.appendChild(publicTextEl);

  if (publicActive) {
    const roleSelect = createRoleSelect(publicRole, async (newRole: string) => {
      const newSettings = { ...settings, publicRole: newRole };
      try {
        await updateProject(slug, { settings: newSettings });
        renderShareContent(container, shadowRoot, slug, visibility, allowedEmails, newSettings);
      } catch {
        showInlineError(visSection, 'Failed to update');
      }
    });
    publicOpt.appendChild(roleSelect);
  } else {
    publicOpt.addEventListener('click', async () => {
      try {
        await updateProject(slug, { visibility: 'public' });
        renderShareContent(container, shadowRoot, slug, 'public', allowedEmails, settings);
      } catch {
        showInlineError(visSection, 'Failed to update');
      }
    });
  }

  // Restricted option
  const restrictedActive = visibility === 'restricted';
  const restrictedDescText = restrictedRole === 'editor'
    ? 'Invited people can edit'
    : restrictedRole === 'commenter'
    ? 'Invited people can comment'
    : 'Invited people can view';

  const restrictedOpt = document.createElement('button');
  restrictedOpt.className = `undraft-share-vis-option${restrictedActive ? ' active' : ''}`;

  const restrictedIconEl = document.createElement('div');
  restrictedIconEl.className = 'undraft-share-vis-icon';
  restrictedIconEl.innerHTML = LOCK_ICON;

  const restrictedTextEl = document.createElement('div');
  restrictedTextEl.className = 'undraft-share-vis-text';
  restrictedTextEl.style.flex = '1';
  restrictedTextEl.style.minWidth = '0';
  restrictedTextEl.innerHTML = `
    <div class="undraft-share-vis-label">Restricted</div>
    <div class="undraft-share-vis-desc">${restrictedDescText}</div>
  `;

  restrictedOpt.appendChild(restrictedIconEl);
  restrictedOpt.appendChild(restrictedTextEl);

  if (restrictedActive) {
    const roleSelect = createRoleSelect(restrictedRole, async (newRole: string) => {
      const newSettings = { ...settings, restrictedRole: newRole };
      try {
        await updateProject(slug, { settings: newSettings });
        renderShareContent(container, shadowRoot, slug, visibility, allowedEmails, newSettings);
      } catch {
        showInlineError(visSection, 'Failed to update');
      }
    });
    restrictedOpt.appendChild(roleSelect);
  } else {
    restrictedOpt.addEventListener('click', async () => {
      try {
        await updateProject(slug, { visibility: 'restricted' });
        renderShareContent(container, shadowRoot, slug, 'restricted', allowedEmails, settings);
      } catch {
        showInlineError(visSection, 'Failed to update');
      }
    });
  }

  visOptions.appendChild(publicOpt);
  visOptions.appendChild(restrictedOpt);
  visSection.appendChild(visLabel);
  visSection.appendChild(visOptions);
  container.appendChild(visSection);

  // --- Email list (only when restricted) ---
  if (restrictedActive) {
    const emailSection = document.createElement('div');
    emailSection.className = 'undraft-share-section';

    const emailLabel = document.createElement('div');
    emailLabel.className = 'undraft-share-section-label';
    emailLabel.textContent = 'People with access';

    const emailForm = document.createElement('div');
    emailForm.className = 'undraft-share-email-form';

    const emailInput = document.createElement('input');
    emailInput.className = 'undraft-share-email-input';
    emailInput.type = 'email';
    emailInput.placeholder = 'Add email address...';

    const addBtn = document.createElement('button');
    addBtn.className = 'undraft-share-add-btn';
    addBtn.textContent = 'Add';
    addBtn.addEventListener('click', async () => {
      const email = emailInput.value.trim().toLowerCase();
      if (!email || !email.includes('@')) return;
      if (allowedEmails.includes(email)) { emailInput.value = ''; return; }
      addBtn.disabled = true;
      addBtn.textContent = '...';
      try {
        const newEmails = [...allowedEmails, email];
        await updateProject(slug, { allowedEmails: newEmails });
        renderShareContent(container, shadowRoot, slug, visibility, newEmails, settings);
      } catch {
        addBtn.disabled = false;
        addBtn.textContent = 'Add';
        showInlineError(emailForm, 'Failed to add email');
      }
    });

    emailInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); addBtn.click(); }
    });

    emailForm.appendChild(emailInput);
    emailForm.appendChild(addBtn);
    emailSection.appendChild(emailLabel);
    emailSection.appendChild(emailForm);

    if (allowedEmails.length > 0) {
      const emailList = document.createElement('div');
      emailList.className = 'undraft-share-email-list';

      for (const email of allowedEmails) {
        const row = document.createElement('div');
        row.className = 'undraft-share-email-row';

        const emailText = document.createElement('span');
        emailText.className = 'undraft-share-email-text';
        emailText.textContent = email;

        const removeBtn = document.createElement('button');
        removeBtn.className = 'undraft-share-email-remove';
        removeBtn.innerHTML = X_ICON;
        removeBtn.title = 'Remove';
        removeBtn.addEventListener('click', async () => {
          removeBtn.disabled = true;
          try {
            const newEmails = allowedEmails.filter((e) => e !== email);
            await updateProject(slug, { allowedEmails: newEmails });
            renderShareContent(container, shadowRoot, slug, visibility, newEmails, settings);
          } catch {
            removeBtn.disabled = false;
            showInlineError(row, 'Failed to remove');
          }
        });

        row.appendChild(emailText);
        row.appendChild(removeBtn);
        emailList.appendChild(row);
      }

      emailSection.appendChild(emailList);
    }

    container.appendChild(emailSection);
  }
}

function createRoleSelect(currentRole: string, onChange: (role: 'viewer' | 'commenter' | 'editor') => void): HTMLSelectElement {
  const select = document.createElement('select');
  select.className = 'undraft-share-role-select';
  select.innerHTML = `
    <option value="editor"${currentRole === 'editor' ? ' selected' : ''}>Can edit</option>
    <option value="commenter"${currentRole === 'commenter' ? ' selected' : ''}>Can comment</option>
    <option value="viewer"${currentRole === 'viewer' ? ' selected' : ''}>Can view</option>
  `;
  select.addEventListener('click', (e) => e.stopPropagation());
  select.addEventListener('change', () => {
    onChange(select.value as 'viewer' | 'commenter' | 'editor');
  });
  return select;
}

function showInlineError(parent: HTMLElement, message: string) {
  const existing = parent.querySelector('.undraft-share-error');
  if (existing) existing.remove();
  const err = document.createElement('p');
  err.className = 'undraft-share-error';
  err.style.cssText = 'color: #ef4444; font-size: 12px; margin-top: 6px;';
  err.textContent = message;
  parent.appendChild(err);
  setTimeout(() => err.remove(), 3000);
}
