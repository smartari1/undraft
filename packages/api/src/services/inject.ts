export interface InjectConfig {
  projectId: string;
  projectSlug: string;
  projectName: string;
  versionNumber: number;
  versionId: string;
  overlayUrl: string;
  apiUrl: string;
  isOwner: boolean;
  canComment: boolean;
  canUpload: boolean;
  canDownload: boolean;
  canEdit: boolean;
  userId: string | null;
  userName: string | null;
  userAvatar: string | null;
  visibility: string;
  ga4MeasurementId?: string;
}

export function injectSDK(html: string, config: InjectConfig): string {
  const { ga4MeasurementId, ...clientConfig } = config;
  const configScript = `<script>window.__UNDRAFT__=${JSON.stringify(clientConfig)};</script>`;
  const overlayScript = `<script src="${config.overlayUrl}" defer></script>`;

  let ga4Script = '';
  if (config.ga4MeasurementId) {
    const id = config.ga4MeasurementId;
    ga4Script = `<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>` +
      `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}` +
      `gtag('js',new Date());gtag('config','${id}');</script>\n`;
  }

  const injection = `${ga4Script}${configScript}\n${overlayScript}`;

  // Try to inject before </body>
  if (html.includes('</body>')) {
    return html.replace('</body>', `${injection}\n</body>`);
  }

  // Fallback: inject before </html>
  if (html.includes('</html>')) {
    return html.replace('</html>', `${injection}\n</html>`);
  }

  // Last resort: append
  return html + `\n${injection}`;
}

export function injectBaseHref(html: string, href: string): string {
  // Replace existing <base> tag if present
  const baseRegex = /<base\s[^>]*>/i;
  if (baseRegex.test(html)) {
    return html.replace(baseRegex, `<base href="${href}">`);
  }
  // Insert after <head>
  const headMatch = html.match(/<head[^>]*>/i);
  if (headMatch) {
    const idx = html.indexOf(headMatch[0]) + headMatch[0].length;
    return html.slice(0, idx) + `<base href="${href}">` + html.slice(idx);
  }
  // Fallback: prepend
  return `<base href="${href}">` + html;
}

export function rewriteAbsolutePaths(html: string): string {
  // Convert absolute paths to relative so <base> can resolve them correctly.
  // src="/assets/main.js" → src="assets/main.js"
  // Skips protocol-relative //cdn.example.com and data: URIs
  return html.replace(
    /((?:src|href|action|poster)=["'])\/(?![\/])/gi,
    '$1'
  );
}

let idCounter = 0;

export function assignElementIds(html: string): string {
  idCounter = 0;

  // Assign data-f-id to significant elements that don't already have one.
  // Order matters: existing tags stay at the front to preserve IDs for
  // saved comment anchors across releases. New tags go at the end.
  const significantTags = [
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'img', 'button', 'a',
    'section', 'article', 'div', 'form', 'input', 'textarea', 'nav',
    'header', 'footer', 'main',
    'label', 'span', 'li', 'td', 'th', 'figcaption', 'blockquote', 'cite', 'dt', 'dd',
  ];

  let result = html;
  for (const tag of significantTags) {
    // Match opening tags that don't already have data-f-id
    // (?=[\s>/]) ensures exact tag name match (prevents <a matching <aside, <p matching <path)
    const regex = new RegExp(`<${tag}(?=[\\s>/])((?![^>]*data-f-id)[^>]*)>`, 'gi');
    result = result.replace(regex, (match, attrs) => {
      const id = `f-${idCounter++}`;
      return `<${tag} data-f-id="${id}"${attrs}>`;
    });
  }

  return result;
}
