/**
 * First-party Shopify & core theme allowlist.
 *
 * INVARIANT: ThemeLedger must NEVER flag or delete first-party Shopify code,
 * Shopify CDN assets, Shopify core analytics/checkout scripts, or standard
 * first-party theme files (Dawn, Impulse, and standard OS 2.0 theme architecture).
 */

/** Domains owned by Shopify or standard browser/web-platform infrastructure */
export const FIRST_PARTY_DOMAINS: readonly string[] = [
  "shopify.com",
  "cdn.shopify.com",
  "cdn.shopifycloud.com",
  "fonts.shopifycdn.com",
  "shop.app",
  "pay.shopify.com",
  "checkout.shopifycs.com",
  "monorail-edge.shopifysvc.com",
  "shopifysvc.com",
  "myshopify.com",
  "shopifycdn.com",
  "shopifycloud.com",
  "shopify-assets.shopifycdn.com",
  "extensions.shopifycdn.com",
];

/**
 * Standard first-party Shopify OS 2.0 / Dawn / Impulse-like theme file patterns.
 * Files matching these are never classified as orphaned third-party app files.
 */
const FIRST_PARTY_FILE_PATTERNS: readonly RegExp[] = [
  /^layout\/(theme|password|gift_card|checkout)\.liquid$/i,
  /^config\/(settings_schema|settings_data)\.json$/i,
  /^locales\/.+\.json$/i,
  /^templates\/.+\.(json|liquid)$/i,
  // Core Dawn & Impulse sections
  /^sections\/(header|footer|announcement-bar|main-.*|featured-.*|collection-.*|image-.*|rich-text|multicolumn|collage|video|newsletter|slideshow|custom-liquid|apps|contact-form|collapsible-content|email-signup-banner|page|hero|promo-grid|text-columns|testimonials|blog-posts|logo-list|map|faq|toolbar|header-group|footer-group)\.(liquid|json)$/i,
  // Core Dawn & Impulse snippets
  /^snippets\/(meta-tags|card-product|card-collection|card-article|price|icon-.*|cart-drawer|cart-notification|facets|pagination|product-media.*|product-thumbnail|product-variant-.*|product-grid-item|product-images|product-form|product-template|buy-buttons|quantity-popover|share-button|social-icons|country-localization|language-localization|header-.*|footer-.*|search-.*|predictive-search.*|css-variables|font-face|social-meta-tags|breadcrumbs|article-grid-item|collection-grid-item|collection-sidebar|drawer-menu|cart-item|newsletter-form|page-block-.*|subcollections|tab|variant-button|variant-dropdown|swatch|gift-card-recipient-form)\.(liquid)$/i,
  // Core Dawn & Impulse assets
  /^assets\/(base|theme|theme-editor|component-.*|section-.*|template-.*|customer|global|constants|pubsub|cart|cart-drawer|cart-notification|details-disclosure|details-modal|facets|localization-form|magnify|media-gallery|pickup-availability|predictive-search|product-form|product-info|product-modal|product-model|quick-add|quick-order-list|recipient-form|search-form|share|show-more|slider|animations|vendor-scripts-.*|photoswipe.*|flickity.*|lazysizes.*)\.(css|js|min\.js|min\.css|svg|woff2?)$/i,
];

/**
 * Protected Shopify core runtime directives that must NEVER be flagged or removed
 * by any signature or heuristic.
 */
const PROTECTED_SHOPIFY_CORE_PATTERNS: readonly RegExp[] = [
  /\{\{\s*content_for_header\s*\}\}/,
  /\{\{\s*content_for_layout\s*\}\}/,
  /\|\s*payment_type_svg_tag\b/,
  /\bwindow\.Shopify\b/,
  /\bShopify\.(designMode|theme|shop|currency|country|locale|routes|cdnHost|Analytics|PaymentButton|formatMoney|OptionSelectors)\b/,
  /\bblock\.shopify_attributes\b/,
];

/**
 * First-party Liquid/JS expressions that must never be flagged by heuristics.
 */
const FIRST_PARTY_LINE_PATTERNS: readonly RegExp[] = [
  ...PROTECTED_SHOPIFY_CORE_PATTERNS,
  /\|\s*shopify_asset_url\b/,
  /\|\s*asset_url\b/,
  /\|\s*asset_img_url\b/,
  /\|\s*image_url\b/,
  /\bshop\.permanent_domain\b/,
  /\brequest\.design_mode\b/,
  /\bsection\.settings\b/,
  /cdn\.shopify\.com/i,
  /cdn\.shopifycloud\.com/i,
  /fonts\.shopifycdn\.com/i,
  /fonts\.googleapis\.com/i,
  /fonts\.gstatic\.com/i,
  /use\.typekit\.net/i,
  /www\.w3\.org\/2000\/svg/i,
  /schema\.org/i,
];

/**
 * Extracts hostname from a URL string (handles protocol-relative //cdn.example.com/x.js).
 */
export function extractHostname(rawUrl: string): string | null {
  const trimmed = rawUrl.trim().replace(/^['"]|['"]$/g, "");
  if (!trimmed || trimmed.startsWith("{{") || trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return null;
  }
  try {
    const normalized = trimmed.startsWith("//") ? `https:${trimmed}` : trimmed;
    const parsed = new URL(normalized);
    return parsed.hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Returns true if the URL or hostname belongs to Shopify first-party infrastructure
 * or standard web fonts/platform endpoints.
 */
export function isFirstPartyDomain(urlOrHost: string): boolean {
  const host = urlOrHost.includes("://") || urlOrHost.startsWith("//")
    ? extractHostname(urlOrHost)
    : urlOrHost.trim().toLowerCase();

  if (!host) {
    return true; // Relative or Liquid-interpolated local path
  }

  return FIRST_PARTY_DOMAINS.some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );
}

/**
 * Returns true if the theme file path is a recognized first-party Shopify / Dawn / Impulse file.
 */
export function isFirstPartyFile(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, "/").replace(/^\/+/, "");
  return FIRST_PARTY_FILE_PATTERNS.some((pattern) => pattern.test(normalized));
}

/**
 * Returns true if a line contains protected Shopify core directives
 * (e.g. content_for_header, content_for_layout) that must never be flagged or deleted.
 */
export function isProtectedShopifyCoreLine(line: string): boolean {
  return PROTECTED_SHOPIFY_CORE_PATTERNS.some((pattern) => pattern.test(line));
}

/**
 * Returns true if a line contains first-party Shopify runtime/asset code
 * that must never be flagged by heuristics.
 */
export function isFirstPartyLine(line: string): boolean {
  return FIRST_PARTY_LINE_PATTERNS.some((pattern) => pattern.test(line));
}
