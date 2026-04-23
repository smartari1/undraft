import { OVERLAY_STYLES } from './styles.js';

export function createShell(): { host: HTMLElement; shadowRoot: ShadowRoot } {
  const host = document.createElement('div');
  host.setAttribute('data-undraft-root', '');

  const shadowRoot = host.attachShadow({ mode: 'open' });

  // Apply styles via adoptedStyleSheets
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(OVERLAY_STYLES);
  shadowRoot.adoptedStyleSheets = [sheet];

  document.body.appendChild(host);

  return { host, shadowRoot };
}
