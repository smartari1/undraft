import { useEffect } from 'react';

interface HeadOptions {
  title: string;
  description?: string;
  canonical?: string;
  noindex?: boolean;
}

/**
 * Updates document head on client-side SPA navigation.
 * Server-side injection handles the initial load for crawlers.
 */
export function useHead({ title, description, canonical, noindex }: HeadOptions) {
  useEffect(() => {
    document.title = title;

    if (description) {
      setMeta('description', description);
      setMetaProperty('og:description', description);
      setMetaProperty('twitter:description', description);
    }

    setMetaProperty('og:title', title);
    setMetaProperty('twitter:title', title);

    if (canonical) {
      let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = canonical;
      setMetaProperty('og:url', canonical);
    }

    let robotsMeta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (noindex) {
      if (!robotsMeta) {
        robotsMeta = document.createElement('meta');
        robotsMeta.name = 'robots';
        document.head.appendChild(robotsMeta);
      }
      robotsMeta.content = 'noindex, nofollow';
    } else if (robotsMeta) {
      robotsMeta.remove();
    }
  }, [title, description, canonical, noindex]);
}

function setMeta(name: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.name = name;
    document.head.appendChild(el);
  }
  el.content = content;
}

function setMetaProperty(property: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[property="${property}"]`);
  if (!el) {
    el = document.querySelector<HTMLMetaElement>(`meta[name="${property}"]`);
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('property', property);
    document.head.appendChild(el);
  }
  el.content = content;
}
