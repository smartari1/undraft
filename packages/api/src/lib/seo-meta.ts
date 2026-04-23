const SITE_URL = 'https://undraft.page';
const SITE_NAME = 'Undraft';
const DEFAULT_OG_IMAGE = `${SITE_URL}/undraft-logo.png`;

interface PageMeta {
  title: string;
  description: string;
  canonical: string;
  ogType?: string;
  ogImage?: string;
  noindex?: boolean;
  jsonLd?: Record<string, unknown>;
}

const PAGE_META: Record<string, PageMeta> = {
  '/': {
    title: 'Undraft - Review & Collaborate on AI-Generated Web Apps',
    description:
      'Comment directly on live web apps. Upload your AI-generated code, share a URL, and collaborate with your team — leave feedback, pin comments to elements, and iterate together in real time.',
    canonical: SITE_URL,
    ogType: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: SITE_NAME,
      url: SITE_URL,
      applicationCategory: 'CollaborationApplication',
      operatingSystem: 'Web',
      description:
        'Comment directly on live web apps. Share AI-generated projects with your team and collaborate with pinned comments, version history, and real-time feedback.',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    },
  },
  '/privacy': {
    title: 'Privacy Policy - Undraft',
    description:
      'Learn how Undraft handles your data. Our privacy policy covers data collection, usage, storage, and your rights as a user.',
    canonical: `${SITE_URL}/privacy`,
  },
  '/dashboard': {
    title: 'Dashboard - Undraft',
    description: 'Manage your projects on Undraft.',
    canonical: `${SITE_URL}/dashboard`,
    noindex: true,
  },
};

const DEFAULT_META: PageMeta = {
  title: 'Undraft - Review & Collaborate on AI-Generated Web Apps',
  description:
    'Comment directly on live web apps. Share AI-generated projects with your team and collaborate together.',
  canonical: SITE_URL,
};

function getMetaForPath(path: string): PageMeta {
  // Exact match
  if (PAGE_META[path]) return PAGE_META[path];

  // Starts-with match for nested routes (e.g. /dashboard/xxx)
  for (const [route, meta] of Object.entries(PAGE_META)) {
    if (path.startsWith(route + '/')) return meta;
  }

  return DEFAULT_META;
}

export function injectSEOMeta(html: string, requestPath: string): string {
  const meta = getMetaForPath(requestPath);
  const ogImage = meta.ogImage || DEFAULT_OG_IMAGE;
  const ogType = meta.ogType || 'website';

  // Build replacement <head> content
  const metaTags = [
    `<title>${escHtml(meta.title)}</title>`,
    `<meta name="description" content="${escAttr(meta.description)}" />`,
    `<link rel="canonical" href="${escAttr(meta.canonical)}" />`,

    // Open Graph
    `<meta property="og:title" content="${escAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escAttr(meta.description)}" />`,
    `<meta property="og:type" content="${escAttr(ogType)}" />`,
    `<meta property="og:url" content="${escAttr(meta.canonical)}" />`,
    `<meta property="og:image" content="${escAttr(ogImage)}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,

    // Twitter Card
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escAttr(meta.description)}" />`,
    `<meta name="twitter:image" content="${escAttr(ogImage)}" />`,
  ];

  if (meta.noindex) {
    metaTags.push(`<meta name="robots" content="noindex, nofollow" />`);
  }

  if (meta.jsonLd) {
    const cleaned = JSON.parse(JSON.stringify(meta.jsonLd, (_, v) => v === undefined ? undefined : v));
    metaTags.push(`<script type="application/ld+json">${JSON.stringify(cleaned)}</script>`);
  }

  const injection = metaTags.join('\n    ');

  // Replace existing <title>
  let result = html.replace(/<title>[^<]*<\/title>/, '');

  // Remove existing meta tags we'll replace
  result = result.replace(/<meta\s+name="description"[^>]*\/?>/i, '');
  result = result.replace(/<meta\s+property="og:title"[^>]*\/?>/i, '');
  result = result.replace(/<meta\s+property="og:description"[^>]*\/?>/i, '');
  result = result.replace(/<meta\s+property="og:type"[^>]*\/?>/i, '');
  result = result.replace(/<meta\s+property="og:url"[^>]*\/?>/i, '');
  result = result.replace(/<meta\s+property="og:image"[^>]*\/?>/i, '');

  // Inject after <meta charset> or after <head>
  const charsetMatch = result.match(/<meta\s+charset="[^"]*"\s*\/?>/i);
  if (charsetMatch) {
    const idx = result.indexOf(charsetMatch[0]) + charsetMatch[0].length;
    result = result.slice(0, idx) + '\n    ' + injection + result.slice(idx);
  } else if (result.includes('<head>')) {
    result = result.replace('<head>', '<head>\n    ' + injection);
  }

  return result;
}

function escHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// --- robots.txt ---

export const ROBOTS_TXT = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /dashboard
Disallow: /billing
Disallow: /admin
Disallow: /project/

Sitemap: ${SITE_URL}/sitemap.xml
Sitemap: ${SITE_URL}/blog/sitemap-0.xml
`;

// --- sitemap.xml ---

export function generateSitemap(): string {
  const pages = [
    { loc: '/', priority: '1.0', changefreq: 'weekly' },
    { loc: '/blog/', priority: '0.9', changefreq: 'weekly' },
    { loc: '/privacy', priority: '0.3', changefreq: 'yearly' },
  ];

  const urls = pages
    .map(
      (p) => `  <url>
    <loc>${SITE_URL}${p.loc}</loc>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;
}
