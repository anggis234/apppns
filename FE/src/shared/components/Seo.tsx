import { useEffect } from 'react';

const SITE_NAME = 'Jadi Negri';
const DEFAULT_DESCRIPTION =
  'Platform bimbel dan tryout online CPNS, SNBT, PPPK, dan BUMN dengan simulasi CAT BKN real-time, auto-save tahan gangguan koneksi, passing grade akurat, dan pembahasan lengkap.';
const DEFAULT_KEYWORDS =
  'tryout CPNS, simulasi CAT BKN, bimbel CPNS online, tryout PPPK, tryout SNBT, tryout BUMN, latihan soal SKD TWK TIU TKP, Jadi Negri';
const DEFAULT_IMAGE = '/og-image.jpg';

export interface SeoProps {
  title?: string;
  /** Set true to use `title` verbatim without appending `| Jadi Negri`. */
  noSuffix?: boolean;
  description?: string;
  keywords?: string;
  /** Path relative to site root, e.g. `/program` or `/artikel/tips-cpns`. */
  canonicalPath?: string;
  ogType?: 'website' | 'article' | 'product';
  ogImage?: string;
  noIndex?: boolean;
  /** Optional Schema.org JSON-LD object(s) injected for this page. */
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

function getSiteOrigin(): string {
  const envUrl = import.meta.env.VITE_SITE_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return '';
}

function resolveAbsoluteUrl(pathOrUrl: string, origin: string): string {
  if (!pathOrUrl) return origin;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const normalized = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${origin}${normalized}`;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

const PAGE_JSON_LD_ID = 'page-seo-jsonld';

/**
 * Manages per-route document title, meta tags, Open Graph, Twitter Card,
 * canonical link, and Schema.org JSON-LD structured data for Google & AI search.
 */
export function Seo({
  title,
  noSuffix = false,
  description = DEFAULT_DESCRIPTION,
  keywords = DEFAULT_KEYWORDS,
  canonicalPath,
  ogType = 'website',
  ogImage = DEFAULT_IMAGE,
  noIndex = false,
  jsonLd,
}: SeoProps) {
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const origin = getSiteOrigin();
    const fullTitle = title
      ? noSuffix || title.includes(SITE_NAME)
        ? title
        : `${title} | ${SITE_NAME}`
      : `${SITE_NAME} — Platform Bimbel & Tryout Seleksi Nasional`;

    document.title = fullTitle;

    const cleanDescription = description.replace(/\s+/g, ' ').trim().slice(0, 300);
    const currentPath =
      canonicalPath ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
    const canonicalUrl = resolveAbsoluteUrl(currentPath, origin);
    const imageUrl = resolveAbsoluteUrl(ogImage || DEFAULT_IMAGE, origin);
    const robotsValue = noIndex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

    upsertMeta('name', 'description', cleanDescription);
    upsertMeta('name', 'keywords', keywords);
    upsertMeta('name', 'robots', robotsValue);

    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:site_name', SITE_NAME);
    upsertMeta('property', 'og:locale', 'id_ID');
    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:description', cleanDescription);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', imageUrl);

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', fullTitle);
    upsertMeta('name', 'twitter:description', cleanDescription);
    upsertMeta('name', 'twitter:image', imageUrl);

    upsertCanonical(canonicalUrl);

    const existingScript = document.getElementById(PAGE_JSON_LD_ID);
    if (serializedJsonLd) {
      const script = existingScript ?? document.createElement('script');
      script.id = PAGE_JSON_LD_ID;
      script.setAttribute('type', 'application/ld+json');
      script.textContent = serializedJsonLd;
      if (!existingScript) {
        document.head.appendChild(script);
      }
    } else if (existingScript) {
      existingScript.remove();
    }

    return () => {
      const script = document.getElementById(PAGE_JSON_LD_ID);
      if (script) {
        script.remove();
      }
    };
  }, [
    title,
    noSuffix,
    description,
    keywords,
    canonicalPath,
    ogType,
    ogImage,
    noIndex,
    serializedJsonLd,
  ]);

  return null;
}
