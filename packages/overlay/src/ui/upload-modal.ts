import { uploadVersion } from '../lib/api.js';

export function showUploadModal(shadowRoot: ShadowRoot, slug: string): void {
  const backdrop = document.createElement('div');
  backdrop.className = 'undraft-upload-backdrop';

  const modal = document.createElement('div');
  modal.className = 'undraft-upload-modal';

  const title = document.createElement('div');
  title.className = 'undraft-upload-title';
  title.textContent = 'Upload New Version';

  const dropzone = document.createElement('div');
  dropzone.className = 'undraft-upload-dropzone';
  dropzone.innerHTML = `
    <div class="icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg></div>
    <p>Drop a file here, or click to browse</p>
  `;

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.style.display = 'none';

  const progress = document.createElement('div');
  progress.className = 'undraft-upload-progress';
  progress.style.display = 'none';

  const actions = document.createElement('div');
  actions.className = 'undraft-upload-actions';

  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'undraft-btn';
  cancelBtn.textContent = 'Cancel';

  const uploadBtn = document.createElement('button');
  uploadBtn.className = 'undraft-btn undraft-btn-primary';
  uploadBtn.textContent = 'Upload';
  uploadBtn.disabled = true;

  actions.appendChild(cancelBtn);
  actions.appendChild(uploadBtn);

  modal.appendChild(title);
  modal.appendChild(dropzone);
  modal.appendChild(fileInput);
  modal.appendChild(progress);
  modal.appendChild(actions);
  backdrop.appendChild(modal);

  let selectedFile: File | null = null;

  // Drag & drop
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('dragover');
  });
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    const file = e.dataTransfer?.files[0];
    if (file) {
      selectFile(file);
    }
  });

  // Click to browse
  dropzone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) selectFile(file);
  });

  function selectFile(file: File) {
    selectedFile = file;
    dropzone.innerHTML = `
      <div class="icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div>
      <p style="font-weight: 500; color: #1f2937;" class="undraft-upload-filename"></p>
      <p style="font-size: 12px;">${(file.size / 1024).toFixed(0)} KB</p>
    `;
    // Set filename via textContent to prevent XSS from crafted filenames
    const nameEl = dropzone.querySelector('.undraft-upload-filename');
    if (nameEl) nameEl.textContent = file.name;
    uploadBtn.disabled = false;
  }

  // Upload
  uploadBtn.addEventListener('click', async () => {
    if (!selectedFile) return;
    uploadBtn.disabled = true;
    uploadBtn.textContent = 'Uploading...';
    progress.style.display = 'block';
    progress.textContent = 'Processing file...';

    try {
      await uploadVersion(slug, selectedFile);
      progress.textContent = 'Upload complete! Reloading...';
      setTimeout(() => window.location.reload(), 500);
    } catch (err: any) {
      progress.textContent = `Error: ${err.message}`;
      progress.style.color = '#ef4444';
      uploadBtn.disabled = false;
      uploadBtn.textContent = 'Retry';
    }
  });

  // Close
  function close() {
    backdrop.remove();
  }

  cancelBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  shadowRoot.appendChild(backdrop);
}
