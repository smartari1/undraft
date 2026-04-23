import { extname } from 'path';

export type FileCategory = 'html' | 'image' | 'pdf' | 'code' | 'video' | 'audio' | 'react' | 'markdown' | 'csv' | 'font' | 'binary';

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico', '.bmp', '.avif']);
const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.aac', '.flac', '.m4a']);
const REACT_EXTS = new Set(['.tsx', '.jsx']);
const MARKDOWN_EXTS = new Set(['.md', '.markdown']);
const CSV_EXTS = new Set(['.csv', '.tsv']);
const FONT_EXTS = new Set(['.ttf', '.otf', '.woff', '.woff2']);
const CODE_EXTS = new Set([
  '.js', '.ts', '.mjs', '.cjs',
  '.py', '.rb', '.php', '.go', '.rs', '.java', '.c', '.cpp', '.h', '.hpp', '.cs',
  '.css', '.scss', '.less', '.sass',
  '.json', '.xml', '.yaml', '.yml', '.toml', '.ini', '.cfg',
  '.txt', '.log',
  '.sql', '.graphql', '.gql',
  '.sh', '.bash', '.zsh', '.fish', '.ps1',
  '.dockerfile', '.env.example',
  '.svelte', '.vue', '.astro',
  '.r', '.swift', '.kt', '.scala', '.lua', '.perl', '.pl',
]);
// Files without extensions that are commonly code/text
const CODE_NAMES = new Set([
  'Makefile', 'Dockerfile', 'Rakefile', 'Gemfile', 'Procfile',
  'LICENSE', 'CHANGELOG', 'README', 'TODO',
  '.gitignore', '.dockerignore', '.editorconfig', '.prettierrc', '.eslintrc',
]);

const LANGUAGE_MAP: Record<string, string> = {
  '.js': 'javascript', '.mjs': 'javascript', '.cjs': 'javascript',
  '.ts': 'typescript',
  '.jsx': 'javascript', '.tsx': 'typescript',
  '.py': 'python',
  '.rb': 'ruby',
  '.php': 'php',
  '.go': 'go',
  '.rs': 'rust',
  '.java': 'java',
  '.c': 'c', '.h': 'c',
  '.cpp': 'cpp', '.hpp': 'cpp',
  '.cs': 'csharp',
  '.css': 'css', '.scss': 'scss', '.less': 'less', '.sass': 'sass',
  '.json': 'json',
  '.xml': 'markup',
  '.yaml': 'yaml', '.yml': 'yaml', '.toml': 'toml', '.ini': 'ini',
  '.sql': 'sql',
  '.graphql': 'graphql', '.gql': 'graphql',
  '.sh': 'bash', '.bash': 'bash', '.zsh': 'bash', '.fish': 'bash',
  '.svelte': 'svelte', '.vue': 'markup', '.astro': 'markup',
  '.swift': 'swift', '.kt': 'kotlin', '.scala': 'scala', '.lua': 'lua',
  '.r': 'r', '.pl': 'perl', '.perl': 'perl',
  '.md': 'markdown', '.markdown': 'markdown',
  '.txt': 'plaintext', '.log': 'plaintext',
};

export function getLanguageClass(filename: string): string {
  const ext = extname(filename).toLowerCase();
  return LANGUAGE_MAP[ext] || 'plaintext';
}

export function classifyFile(filename: string): FileCategory {
  const ext = extname(filename).toLowerCase();
  const basename = filename.split('/').pop() || filename;

  if (ext === '.html' || ext === '.htm') return 'html';
  if (ext === '.pdf') return 'pdf';
  if (REACT_EXTS.has(ext)) return 'react';
  if (MARKDOWN_EXTS.has(ext)) return 'markdown';
  if (CSV_EXTS.has(ext)) return 'csv';
  if (IMAGE_EXTS.has(ext)) return 'image';
  if (VIDEO_EXTS.has(ext)) return 'video';
  if (AUDIO_EXTS.has(ext)) return 'audio';
  if (FONT_EXTS.has(ext)) return 'font';
  if (CODE_EXTS.has(ext)) return 'code';
  if (CODE_NAMES.has(basename)) return 'code';

  return 'binary';
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function baseStyles(): string {
  return `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
      background: #0f0f0f;
      color: #e5e5e5;
      min-height: 100vh;
    }
    .viewer-header {
      padding: 12px 24px;
      background: #1a1a1a;
      border-bottom: 1px solid #2a2a2a;
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 14px;
      color: #a0a0a0;
    }
    .viewer-header .filename {
      color: #e5e5e5;
      font-weight: 500;
    }
    .viewer-body {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: calc(100vh - 45px);
      padding: 24px;
    }
  `;
}

function codeStyles(): string {
  return `
    .code-container {
      width: 100%;
      max-width: 960px;
      margin: 0 auto;
      background: #1e1e1e;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid #2a2a2a;
    }
    .code-scroll {
      overflow-x: auto;
      padding: 16px 0;
    }
    pre[class*="language-"] {
      margin: 0;
      padding: 16px;
      background: #1e1e1e;
      font-size: 13px;
      line-height: 1.6;
      tab-size: 2;
    }
    code[class*="language-"] {
      font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', ui-monospace, monospace;
      font-size: 13px;
    }
    /* Line numbers */
    .line-numbers .line-numbers-rows {
      border-right: 1px solid #2a2a2a;
      padding-right: 12px;
    }
    .line-numbers .line-numbers-rows > span:before {
      color: #555;
    }
    /* Fallback table for when Prism doesn't load */
    .code-table {
      border-collapse: collapse;
      width: 100%;
      font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', ui-monospace, monospace;
      font-size: 13px;
      line-height: 1.6;
    }
    .code-table td {
      vertical-align: top;
      white-space: pre;
    }
    .line-num {
      padding: 0 16px;
      text-align: right;
      color: #555;
      user-select: none;
      min-width: 50px;
      border-right: 1px solid #2a2a2a;
    }
    .line-content {
      padding: 0 16px;
      color: #d4d4d4;
    }
  `;
}

function markdownStyles(): string {
  return `
    .md-container {
      width: 100%;
      max-width: 800px;
      margin: 0 auto;
      padding: 32px 24px;
    }
    .md-body {
      color: #d4d4d4;
      font-size: 16px;
      line-height: 1.7;
    }
    .md-body h1 { font-size: 2em; font-weight: 700; margin: 24px 0 16px; color: #e5e5e5; border-bottom: 1px solid #2a2a2a; padding-bottom: 8px; }
    .md-body h2 { font-size: 1.5em; font-weight: 600; margin: 20px 0 12px; color: #e5e5e5; border-bottom: 1px solid #2a2a2a; padding-bottom: 6px; }
    .md-body h3 { font-size: 1.25em; font-weight: 600; margin: 16px 0 8px; color: #e5e5e5; }
    .md-body h4, .md-body h5, .md-body h6 { font-size: 1em; font-weight: 600; margin: 12px 0 8px; color: #e5e5e5; }
    .md-body p { margin: 0 0 16px; }
    .md-body a { color: #818cf8; text-decoration: none; }
    .md-body a:hover { text-decoration: underline; }
    .md-body ul, .md-body ol { margin: 0 0 16px; padding-left: 2em; }
    .md-body li { margin: 4px 0; }
    .md-body blockquote { border-left: 3px solid #6366f1; padding: 8px 16px; margin: 0 0 16px; color: #a0a0a0; background: #1a1a1a; border-radius: 0 4px 4px 0; }
    .md-body code { font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 0.9em; background: #1a1a1a; padding: 2px 6px; border-radius: 4px; color: #e5e5e5; }
    .md-body pre { margin: 0 0 16px; border-radius: 8px; overflow-x: auto; background: #1a1a1a; border: 1px solid #2a2a2a; }
    .md-body pre code { display: block; padding: 16px; background: none; border-radius: 0; }
    .md-body table { border-collapse: collapse; width: 100%; margin: 0 0 16px; }
    .md-body th, .md-body td { border: 1px solid #2a2a2a; padding: 8px 12px; text-align: left; }
    .md-body th { background: #1a1a1a; font-weight: 600; color: #e5e5e5; }
    .md-body img { max-width: 100%; border-radius: 8px; }
    .md-body hr { border: none; border-top: 1px solid #2a2a2a; margin: 24px 0; }
  `;
}

function csvStyles(): string {
  return `
    .csv-container {
      width: 100%;
      max-width: 1200px;
      margin: 0 auto;
      padding: 24px;
    }
    .csv-scroll {
      overflow-x: auto;
      border-radius: 8px;
      border: 1px solid #2a2a2a;
    }
    .csv-table {
      border-collapse: collapse;
      width: 100%;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 13px;
      line-height: 1.5;
    }
    .csv-table thead {
      position: sticky;
      top: 0;
      z-index: 1;
    }
    .csv-table th {
      background: #1a1a1a;
      color: #e5e5e5;
      font-weight: 600;
      padding: 10px 16px;
      text-align: left;
      border-bottom: 2px solid #2a2a2a;
      white-space: nowrap;
    }
    .csv-table td {
      padding: 8px 16px;
      border-bottom: 1px solid #1a1a1a;
      color: #d4d4d4;
      white-space: nowrap;
    }
    .csv-table tbody tr:nth-child(even) { background: #141414; }
    .csv-table tbody tr:hover { background: #1a1a2e; }
    .csv-info {
      padding: 12px 16px;
      background: #1a1a1a;
      border-top: 1px solid #2a2a2a;
      color: #888;
      font-size: 13px;
      border-radius: 0 0 8px 8px;
    }
  `;
}

function fontStyles(): string {
  return `
    .font-container {
      width: 100%;
      max-width: 800px;
      margin: 0 auto;
      padding: 32px 24px;
    }
    .font-sample {
      background: #1a1a1a;
      border: 1px solid #2a2a2a;
      border-radius: 8px;
      padding: 24px;
      margin-bottom: 16px;
    }
    .font-sample-label {
      font-size: 12px;
      color: #666;
      margin-bottom: 8px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    .font-sample-text {
      color: #e5e5e5;
      word-break: break-word;
    }
    .font-charset {
      background: #1a1a1a;
      border: 1px solid #2a2a2a;
      border-radius: 8px;
      padding: 24px;
      color: #d4d4d4;
      font-size: 20px;
      line-height: 1.8;
      letter-spacing: 2px;
    }
  `;
}

function generateArtifactHtml(filename: string): string {
  const escapedName = escapeHtml(filename);

  const script = buildArtifactScript(escapedName);

  // All React usage goes through esm.sh pinned to @18.
  // No UMD globals — that causes React instance mismatches with esm.sh packages.
  // The import rewriter pins react/react-dom to @18 and adds ?deps=react@18
  // to third-party packages, ensuring a single React instance everywhere.
  return '<!DOCTYPE html>\n' +
    '<html lang="en">\n' +
    '<head>\n' +
    '  <meta charset="UTF-8">\n' +
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
    '  <title>' + escapedName + ' - Undraft</title>\n' +
    '  <script src="https://cdn.tailwindcss.com"><\/script>\n' +
    '  <script src="https://unpkg.com/@babel/standalone@7/babel.min.js"><\/script>\n' +
    '  <link rel="preconnect" href="https://esm.sh" />\n' +
    '  <style>\n' +
    '    body { margin: 0; min-height: 100vh; }\n' +
    '    #root { min-height: 100vh; }\n' +
    '    .artifact-loading { display:flex;align-items:center;justify-content:center;min-height:100vh;color:#71717a;font-family:system-ui,sans-serif;gap:8px; }\n' +
    '    .artifact-spinner { width:16px;height:16px;border:2px solid #d4d4d8;border-top-color:#6366f1;border-radius:50%;animation:spin .6s linear infinite; }\n' +
    '    @keyframes spin { to { transform:rotate(360deg) } }\n' +
    '    .artifact-error { padding:32px;font-family:ui-monospace,monospace;font-size:13px;line-height:1.6;color:#fca5a5;background:#18181b;min-height:100vh;white-space:pre-wrap;word-break:break-word; }\n' +
    '    .artifact-error h2 { color:#ef4444;font-family:system-ui,sans-serif;font-size:16px;font-weight:600;margin-bottom:16px; }\n' +
    '    .artifact-error a { color:#818cf8; }\n' +
    '  </style>\n' +
    '</head>\n' +
    '<body>\n' +
    '  <div id="root"><div class="artifact-loading"><div class="artifact-spinner"></div>Loading component...</div></div>\n' +
    '  <script>' + script + '<\/script>\n' +
    '</body>\n' +
    '</html>';
}

function buildArtifactScript(escapedFilename: string): string {
  // This script runs in the browser to: fetch source -> transpile -> render.
  // All React usage goes through esm.sh pinned to @18 to ensure a single instance.
  // Third-party packages get ?deps=react@18,react-dom@18 so esm.sh resolves
  // their React peer deps to the same pinned version.
  return [
    '(async function() {',
    'var root = document.getElementById("root");',
    'function showError(title, detail) {',
    '  root.innerHTML = \'<div class="artifact-error"><h2>\' + title + \'</h2>\' +',
    '    (detail || "").replace(/</g, "&lt;").replace(/>/g, "&gt;") +',
    '    \'<br><br><a href="\' + "' + escapedFilename + '" + \'" download>Download source</a></div>\';',
    '}',
    'try {',
    '  var res = await fetch("' + escapedFilename + '");',
    '  if (!res.ok) throw new Error("Failed to load source: " + res.status);',
    '  var source = await res.text();',
    '',
    '  var transformed = Babel.transform(source, {',
    '    presets: [',
    '      ["react", { runtime: "classic" }],',
    '      ["typescript", { isTSX: true, allExtensions: true }]',
    '    ],',
    '    filename: "' + escapedFilename + '"',
    '  });',
    '',
    '  var code = transformed.code;',
    '',
    '  // Rewrite bare module imports to esm.sh CDN.',
    '  // Pin react/react-dom to @18; add ?deps=react@18 for third-party packages',
    '  // so esm.sh resolves their React peer deps to the same pinned version.',
    '  function rewritePkg(pre, pkg, post) {',
    '    if (pkg === "react" || pkg.startsWith("react/")) {',
    '      return pre + "https://esm.sh/react@18" + pkg.slice(5) + post;',
    '    }',
    '    if (pkg === "react-dom" || pkg.startsWith("react-dom/")) {',
    '      return pre + "https://esm.sh/react-dom@18" + pkg.slice(9) + post;',
    '    }',
    '    return pre + "https://esm.sh/" + pkg + "?deps=react@18,react-dom@18" + post;',
    '  }',
    '  code = code.replace(',
    '    /(from\\s+[\'"])([^.\\/\'"\\\\][^\'"]*)([\'"])/g,',
    '    function(m, pre, pkg, post) { return rewritePkg(pre, pkg, post); }',
    '  );',
    '  code = code.replace(',
    '    /(import\\s+[\'"])([^.\\/\'"\\\\][^\'"]*)([\'"])/g,',
    '    function(m, pre, pkg, post) { return rewritePkg(pre, pkg, post); }',
    '  );',
    '',
    '  // Ensure React is in scope (needed for classic JSX transform)',
    '  if (!/import\\s+React[\\s,{]/.test(code) && !/import\\s+\\*\\s+as\\s+React/.test(code)) {',
    '    code = \'import React from "https://esm.sh/react@18";\\n\' + code;',
    '  }',
    '',
    '  // Execute as ES module via blob URL',
    '  var blob = new Blob([code], { type: "text/javascript" });',
    '  var url = URL.createObjectURL(blob);',
    '  var mod = await import(url);',
    '  URL.revokeObjectURL(url);',
    '',
    '  if (mod.default) {',
    '    var R = await import("https://esm.sh/react@18");',
    '    var RD = await import("https://esm.sh/react-dom@18/client");',
    '    RD.createRoot(root).render(R.default.createElement(mod.default));',
    '  } else {',
    '    showError("No default export", "This file does not export a default React component.\\nAdd: export default function App() { ... }");',
    '  }',
    '} catch(err) {',
    '  showError("Failed to render component", err.message + "\\n\\n" + (err.stack || ""));',
    '}',
    '})();',
  ].join('\n');
}

function generateCodeViewer(filename: string, textContent: string | undefined): { body: string; extraHead: string } {
  const escapedName = escapeHtml(filename);
  const lang = getLanguageClass(filename);
  let content = textContent ?? '';
  const MAX_VIEWER_BYTES = 500 * 1024;
  let truncated = false;
  if (content.length > MAX_VIEWER_BYTES) {
    content = content.slice(0, MAX_VIEWER_BYTES);
    truncated = true;
  }

  const escapedContent = escapeHtml(content);
  const truncMsg = truncated
    ? `<div style="padding:16px;background:#2a2a2a;border-top:1px solid #333;color:#888;font-size:13px;">File truncated for display (${(textContent!.length / 1024).toFixed(0)} KB). Full file available for download: <a href="${escapedName}" download style="color:#6366f1;">${escapedName}</a></div>`
    : '';

  // Use Prism.js for syntax highlighting with line-numbers plugin
  const extraHead = [
    '<link href="https://cdn.jsdelivr.net/npm/prismjs@1/themes/prism-tomorrow.min.css" rel="stylesheet">',
    '<link href="https://cdn.jsdelivr.net/npm/prismjs@1/plugins/line-numbers/prism-line-numbers.min.css" rel="stylesheet">',
    '<script src="https://cdn.jsdelivr.net/npm/prismjs@1/prism.min.js"><\/script>',
    '<script src="https://cdn.jsdelivr.net/npm/prismjs@1/plugins/autoloader/prism-autoloader.min.js"><\/script>',
    '<script src="https://cdn.jsdelivr.net/npm/prismjs@1/plugins/line-numbers/prism-line-numbers.min.js"><\/script>',
  ].join('\n  ');

  const body = `<div style="padding:24px;"><div class="code-container"><div class="code-scroll"><pre class="line-numbers language-${lang}"><code class="language-${lang}">${escapedContent}</code></pre></div>${truncMsg}</div></div>`;

  return { body, extraHead };
}

function generateMarkdownViewer(filename: string, textContent: string | undefined): { body: string; extraHead: string } {
  const escaped = escapeHtml(textContent ?? '');

  const extraHead = [
    '<script src="https://cdn.jsdelivr.net/npm/marked@12/marked.min.js"><\/script>',
    '<link href="https://cdn.jsdelivr.net/npm/prismjs@1/themes/prism-tomorrow.min.css" rel="stylesheet">',
    '<script src="https://cdn.jsdelivr.net/npm/prismjs@1/prism.min.js"><\/script>',
    '<script src="https://cdn.jsdelivr.net/npm/prismjs@1/plugins/autoloader/prism-autoloader.min.js"><\/script>',
  ].join('\n  ');

  const body = `<div class="md-container"><div id="md-output" class="md-body"></div></div>
  <script type="text/markdown" id="md-source">${escaped}</script>
  <script>
    (function() {
      var src = document.getElementById('md-source').textContent;
      var decoded = src.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
      if (typeof marked !== 'undefined') {
        marked.setOptions({ gfm: true, breaks: true });
        document.getElementById('md-output').innerHTML = marked.parse(decoded);
        if (typeof Prism !== 'undefined') Prism.highlightAll();
      } else {
        document.getElementById('md-output').textContent = decoded;
      }
    })();
  <\/script>`;

  return { body, extraHead };
}

function generateCsvViewer(filename: string, textContent: string | undefined): string {
  const content = textContent ?? '';
  const ext = extname(filename).toLowerCase();
  const delimiter = ext === '.tsv' ? '\t' : ',';

  const lines = content.split('\n').filter(l => l.trim());
  const MAX_ROWS = 1000;
  const totalRows = lines.length;
  const displayLines = lines.slice(0, MAX_ROWS + 1); // +1 for header

  const parseRow = (line: string): string[] => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') { current += '"'; i++; }
        else if (ch === '"') { inQuotes = false; }
        else { current += ch; }
      } else {
        if (ch === '"') { inQuotes = true; }
        else if (ch === delimiter) { cells.push(current); current = ''; }
        else { current += ch; }
      }
    }
    cells.push(current);
    return cells;
  };

  if (displayLines.length === 0) {
    return '<div class="csv-container"><p style="color:#888;">Empty file</p></div>';
  }

  const headerCells = parseRow(displayLines[0]);
  const thead = '<thead><tr>' + headerCells.map(c => `<th>${escapeHtml(c)}</th>`).join('') + '</tr></thead>';

  const bodyRows = displayLines.slice(1, MAX_ROWS + 1);
  const tbody = '<tbody>' + bodyRows.map(line => {
    const cells = parseRow(line);
    return '<tr>' + cells.map(c => `<td>${escapeHtml(c)}</td>`).join('') + '</tr>';
  }).join('') + '</tbody>';

  const info = totalRows > MAX_ROWS + 1
    ? `<div class="csv-info">Showing first ${MAX_ROWS} of ${totalRows - 1} data rows</div>`
    : `<div class="csv-info">${totalRows - 1} rows</div>`;

  return `<div class="csv-container"><div class="csv-scroll"><table class="csv-table">${thead}${tbody}</table></div>${info}</div>`;
}

function generateFontViewer(filename: string): string {
  const escapedName = escapeHtml(filename);
  const pangram = 'The quick brown fox jumps over the lazy dog';
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()';
  const sizes = [72, 48, 36, 24, 16];

  const samples = sizes.map(s =>
    `<div class="font-sample"><div class="font-sample-label">${s}px</div><div class="font-sample-text" style="font-family:'PreviewFont',sans-serif;font-size:${s}px;">${pangram}</div></div>`
  ).join('\n');

  return `<style>@font-face { font-family: 'PreviewFont'; src: url('${escapedName}'); }</style>
  <div class="font-container">
    ${samples}
    <div class="font-charset" style="font-family:'PreviewFont',sans-serif;">${chars}</div>
  </div>`;
}

function getCategoryIcon(category: FileCategory): string {
  switch (category) {
    case 'image': return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#818cf8" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>';
    case 'video': return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#818cf8" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>';
    case 'audio': return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#818cf8" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
    case 'pdf': return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';
    case 'code': case 'react': return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>';
    case 'markdown': return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>';
    case 'font': return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>';
    default: return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#888" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';
  }
}

export function generateAutoIndex(files: string[]): string {
  // Group files by directory
  const tree: Record<string, string[]> = {};
  for (const file of files) {
    const parts = file.split('/');
    const dir = parts.length > 1 ? parts.slice(0, -1).join('/') : '.';
    const name = parts[parts.length - 1];
    if (!tree[dir]) tree[dir] = [];
    tree[dir].push(name);
  }

  // Sort directories, root first
  const dirs = Object.keys(tree).sort((a, b) => {
    if (a === '.') return -1;
    if (b === '.') return 1;
    return a.localeCompare(b);
  });

  let rows = '';
  for (const dir of dirs) {
    const dirFiles = tree[dir].sort();
    if (dir !== '.') {
      rows += `<tr class="dir-row"><td colspan="2"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg> ${escapeHtml(dir)}/</td></tr>`;
    }
    for (const name of dirFiles) {
      const fullPath = dir === '.' ? name : `${dir}/${name}`;
      const category = classifyFile(name);
      const icon = getCategoryIcon(category);
      rows += `<tr><td class="file-icon">${icon}</td><td><a href="${escapeHtml(fullPath)}">${escapeHtml(name)}</a></td></tr>`;
    }
  }

  const styles = `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0f0f0f; color: #e5e5e5; min-height: 100vh; }
    .index-container { max-width: 700px; margin: 0 auto; padding: 32px 24px; }
    .index-header { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }
    .index-header h1 { font-size: 20px; font-weight: 600; }
    .index-header .count { font-size: 14px; color: #888; }
    .file-list { width: 100%; border-collapse: collapse; }
    .file-list tr:hover { background: #1a1a2e; }
    .file-list td { padding: 8px 12px; border-bottom: 1px solid #1a1a1a; vertical-align: middle; }
    .file-list a { color: #818cf8; text-decoration: none; }
    .file-list a:hover { text-decoration: underline; }
    .file-icon { width: 32px; text-align: center; }
    .dir-row td { padding: 12px 12px 4px; color: #a0a0a0; font-weight: 500; font-size: 14px; border-bottom: none; display: flex; align-items: center; gap: 8px; }
  `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Index - Undraft</title>
  <style>${styles}</style>
</head>
<body>
  <div class="index-container">
    <div class="index-header">
      <h1>Files</h1>
      <span class="count">${files.length} file${files.length !== 1 ? 's' : ''}</span>
    </div>
    <table class="file-list">
      ${rows}
    </table>
  </div>
</body>
</html>`;
}

export function generateViewerHtml(filename: string, category: FileCategory, textContent?: string): string {
  // React/JSX files get a live artifact runner
  if (category === 'react') {
    return generateArtifactHtml(filename);
  }

  const escapedName = escapeHtml(filename);

  const header = `<div class="viewer-header"><span class="filename">${escapedName}</span></div>`;

  let body: string;
  let extraHead = '';

  switch (category) {
    case 'image':
      body = `<div class="viewer-body"><img src="${escapedName}" alt="${escapedName}" style="max-width:100%;max-height:90vh;border-radius:8px;box-shadow:0 4px 24px rgba(0,0,0,0.4);"></div>`;
      break;

    case 'pdf':
      body = `<div style="height:calc(100vh - 45px);"><embed src="${escapedName}" type="application/pdf" width="100%" height="100%"></div>`;
      break;

    case 'video':
      body = `<div class="viewer-body"><video src="${escapedName}" controls style="max-width:100%;max-height:85vh;border-radius:8px;box-shadow:0 4px 24px rgba(0,0,0,0.4);"></video></div>`;
      break;

    case 'audio':
      body = `<div class="viewer-body" style="flex-direction:column;gap:24px;"><div style="width:120px;height:120px;border-radius:16px;background:#1a1a1a;display:flex;align-items:center;justify-content:center;border:1px solid #2a2a2a;"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg></div><audio src="${escapedName}" controls style="width:320px;"></audio></div>`;
      break;

    case 'code': {
      const result = generateCodeViewer(filename, textContent);
      body = result.body;
      extraHead = result.extraHead;
      break;
    }

    case 'markdown': {
      const result = generateMarkdownViewer(filename, textContent);
      body = result.body;
      extraHead = result.extraHead;
      break;
    }

    case 'csv':
      body = generateCsvViewer(filename, textContent);
      break;

    case 'font':
      body = generateFontViewer(filename);
      break;

    case 'binary':
    default:
      body = `<div class="viewer-body" style="flex-direction:column;gap:16px;text-align:center;"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg><p style="font-size:18px;font-weight:500;color:#e5e5e5;">${escapedName}</p><a href="${escapedName}" download style="display:inline-flex;align-items:center;gap:8px;padding:10px 24px;background:#6366f1;color:#fff;border-radius:8px;text-decoration:none;font-weight:500;font-size:14px;">Download file</a></div>`;
      break;
  }

  let styles = baseStyles();
  if (category === 'code') styles += codeStyles();
  if (category === 'markdown') styles += markdownStyles();
  if (category === 'csv') styles += csvStyles();
  if (category === 'font') styles += fontStyles();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapedName} - Undraft</title>
  ${extraHead}
  <style>${styles}</style>
</head>
<body>
  ${header}
  ${body}
</body>
</html>`;
}
