import type { AppSignature } from "./types";

/**
 * Curated Shopify App Signature Library.
 *
 * Each entry defines:
 * - Known script/CDN domains (also used in Phase 2 PageSpeed script attribution)
 * - Dedicated theme file patterns (snippets/assets/sections injected by the app)
 * - Content patterns (script tags, Liquid renders, marker comments, inline globals, widgets)
 *
 * All regexes are designed to avoid false positives on first-party Dawn/Impulse themes.
 */
export const APP_SIGNATURES: readonly AppSignature[] = [
  {
    id: "sig-klaviyo",
    appSlug: "klaviyo",
    appName: "Klaviyo",
    category: "email_sms",
    domains: ["static.klaviyo.com", "static-tracking.klaviyo.com", "a.klaviyo.com", "fast.a.klaviyo.com"],
    filePatterns: [
      /^snippets\/klaviyo[-_].*\.liquid$/i,
      /^assets\/klaviyo[-_].*\.(js|css)$/i,
    ],
    contentPatterns: [
      {
        patternId: "klaviyo-script",
        label: "Klaviyo onsite script tag",
        regex: /<script[^>]+src=["'][^"']*klaviyo\.com[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
      {
        patternId: "klaviyo-liquid-render",
        label: "Klaviyo Liquid snippet render/include",
        regex: /\{%-?\s*(?:render|include)\s+['"]klaviyo[^'"]*['"][^%]*%\}/i,
        confidence: "high",
        matchType: "liquid_render",
        safeToAutoRemove: true,
      },
      {
        patternId: "klaviyo-global",
        label: "Klaviyo _learnq / klaviyo tracking snippet",
        regex: /\b(?:_learnq\.push|window\._klOnsite|klaviyo\.push)\b/,
        confidence: "high",
        matchType: "inline_global",
        safeToAutoRemove: false,
      },
    ],
  },
  {
    id: "sig-judgeme",
    appSlug: "judgeme",
    appName: "Judge.me Product Reviews",
    category: "reviews",
    domains: ["cdn.judge.me", "cdnwidget.judge.me", "cache.judge.me"],
    filePatterns: [
      /^snippets\/judgeme_.*\.liquid$/i,
      /^assets\/judgeme.*\.(js|css)$/i,
    ],
    contentPatterns: [
      {
        patternId: "judgeme-render",
        label: "Judge.me Liquid render/include",
        regex: /\{%-?\s*(?:render|include)\s+['"]judgeme_[^'"]*['"][^%]*%\}/i,
        confidence: "high",
        matchType: "liquid_render",
        safeToAutoRemove: true,
      },
      {
        patternId: "judgeme-comment",
        label: "Judge.me installation marker comment",
        regex: /(?:<!--|\/\*|\{%-?\s*comment\s*-?%\})\s*Start of Judge\.me code/i,
        confidence: "high",
        matchType: "comment_marker",
        safeToAutoRemove: false,
      },
      {
        patternId: "judgeme-script",
        label: "Judge.me CDN script",
        regex: /<script[^>]+src=["'][^"']*judge\.me[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
      {
        patternId: "judgeme-widget",
        label: "Judge.me review widget container",
        regex: /class=["'][^"']*\bjdgm-(?:widget|preview-badge|rev-widg)\b[^"']*["']/i,
        confidence: "medium",
        matchType: "dom_widget",
        safeToAutoRemove: false,
      },
    ],
  },
  {
    id: "sig-loox",
    appSlug: "loox",
    appName: "Loox Product Reviews",
    category: "reviews",
    domains: ["loox.io", "cdn.loox.io"],
    filePatterns: [
      /^snippets\/loox[-_].*\.liquid$/i,
      /^assets\/loox[-_].*\.(js|css)$/i,
    ],
    contentPatterns: [
      {
        patternId: "loox-script",
        label: "Loox widget script",
        regex: /<script[^>]+src=["'][^"']*loox\.io[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
      {
        patternId: "loox-render",
        label: "Loox Liquid snippet render",
        regex: /\{%-?\s*(?:render|include)\s+['"]loox[^'"]*['"][^%]*%\}/i,
        confidence: "high",
        matchType: "liquid_render",
        safeToAutoRemove: true,
      },
      {
        patternId: "loox-metafield",
        label: "Loox global_html_head / widget div",
        regex: /shop\.metafields\.loox\.global_html_head|id=["']looxReviews["']/i,
        confidence: "high",
        matchType: "dom_widget",
        safeToAutoRemove: false,
      },
    ],
  },
  {
    id: "sig-yotpo",
    appSlug: "yotpo",
    appName: "Yotpo Reviews & Loyalty",
    category: "reviews",
    domains: ["staticw2.yotpo.com", "cdn-widgetsrepository.yotpo.com", "cdn-widget-assets.yotpo.com"],
    filePatterns: [
      /^snippets\/yotpo[-_].*\.liquid$/i,
      /^assets\/yotpo[-_].*\.(js|css)$/i,
    ],
    contentPatterns: [
      {
        patternId: "yotpo-script",
        label: "Yotpo loader script",
        regex: /<script[^>]+src=["'][^"']*yotpo\.com[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
      {
        patternId: "yotpo-widget",
        label: "Yotpo widget markup",
        regex: /class=["'][^"']*\byotpo\s+yotpo-(?:main-widget|bottomLine|star-rating)\b[^"']*["']/i,
        confidence: "high",
        matchType: "dom_widget",
        safeToAutoRemove: false,
      },
      {
        patternId: "yotpo-render",
        label: "Yotpo Liquid snippet render",
        regex: /\{%-?\s*(?:render|include)\s+['"]yotpo[^'"]*['"][^%]*%\}/i,
        confidence: "high",
        matchType: "liquid_render",
        safeToAutoRemove: true,
      },
    ],
  },
  {
    id: "sig-privy",
    appSlug: "privy",
    appName: "Privy Popups & Email",
    category: "popups",
    domains: ["widget.privy.com", "cdn.privy.com"],
    filePatterns: [
      /^snippets\/privy[-_].*\.liquid$/i,
    ],
    contentPatterns: [
      {
        patternId: "privy-script",
        label: "Privy widget script",
        regex: /<script[^>]+src=["'][^"']*privy\.com[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
      {
        patternId: "privy-global",
        label: "Privy inline config global",
        regex: /\bwindow\._d_site\b|\b_d_site\s*=/,
        confidence: "medium",
        matchType: "inline_global",
        safeToAutoRemove: false,
      },
    ],
  },
  {
    id: "sig-gorgias",
    appSlug: "gorgias",
    appName: "Gorgias Helpdesk & Chat",
    category: "support",
    domains: ["config.gorgias.chat", "config.gorgias.io", "bundle.gorgias.chat"],
    filePatterns: [
      /^snippets\/gorgias[-_].*\.liquid$/i,
    ],
    contentPatterns: [
      {
        patternId: "gorgias-script",
        label: "Gorgias chat bundle script",
        regex: /<script[^>]+src=["'][^"']*gorgias\.(?:chat|io)[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
      {
        patternId: "gorgias-comment",
        label: "Gorgias chat widget marker comment",
        regex: /<!--\s*Gorgias Chat Widget Start\s*-->/i,
        confidence: "high",
        matchType: "comment_marker",
        safeToAutoRemove: false,
      },
    ],
  },
  {
    id: "sig-recharge",
    appSlug: "recharge",
    appName: "Recharge Subscriptions",
    category: "subscriptions",
    domains: ["static.rechargecdn.com", "cdn.rechargepayments.com"],
    filePatterns: [
      /^snippets\/subscription-(?:product|cart-footer|theme-footer)\.liquid$/i,
      /^snippets\/recharge[-_].*\.liquid$/i,
      /^assets\/recharge.*\.(js|css)$/i,
    ],
    contentPatterns: [
      {
        patternId: "recharge-render",
        label: "Recharge subscription snippet include/render",
        regex: /\{%-?\s*(?:render|include)\s+['"](?:subscription-(?:product|cart-footer|theme-footer)|recharge[^'"]*)['"][^%]*%\}/i,
        confidence: "high",
        matchType: "liquid_render",
        safeToAutoRemove: true,
      },
      {
        patternId: "recharge-script",
        label: "Recharge CDN script",
        regex: /<script[^>]+src=["'][^"']*(?:rechargecdn|rechargepayments)\.com[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
      {
        patternId: "recharge-comment",
        label: "Recharge Subscriptions marker comment",
        regex: /<!--\s*Begin ReCharge code\s*-->/i,
        confidence: "high",
        matchType: "comment_marker",
        safeToAutoRemove: false,
      },
    ],
  },
  {
    id: "sig-smile",
    appSlug: "smile",
    appName: "Smile.io Loyalty & Rewards",
    category: "loyalty",
    domains: ["js.smile.io", "cdn.sweettooth.io"],
    filePatterns: [
      /^snippets\/smile[-_].*\.liquid$/i,
    ],
    contentPatterns: [
      {
        patternId: "smile-script",
        label: "Smile.io script tag",
        regex: /<script[^>]+src=["'][^"']*(?:smile\.io|sweettooth\.io)[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
      {
        patternId: "smile-render",
        label: "Smile.io initializer snippet",
        regex: /\{%-?\s*(?:render|include)\s+['"]smile-initializer['"][^%]*%\}/i,
        confidence: "high",
        matchType: "liquid_render",
        safeToAutoRemove: true,
      },
    ],
  },
  {
    id: "sig-shogun",
    appSlug: "shogun",
    appName: "Shogun Page Builder",
    category: "page_builder",
    domains: ["lib.getshogun.com", "cdn.getshogun.com"],
    filePatterns: [
      /^snippets\/shogun-.*\.liquid$/i,
      /^assets\/shogun.*\.(js|css)$/i,
      /^templates\/.*shogun.*\.liquid$/i,
    ],
    contentPatterns: [
      {
        patternId: "shogun-render",
        label: "Shogun head/content snippet render",
        regex: /\{%-?\s*(?:render|include)\s+['"]shogun-(?:head|products|content)['"][^%]*%\}/i,
        confidence: "high",
        matchType: "liquid_render",
        safeToAutoRemove: true,
      },
      {
        patternId: "shogun-script",
        label: "Shogun CDN script",
        regex: /<script[^>]+src=["'][^"']*getshogun\.com[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
    ],
  },
  {
    id: "sig-pagefly",
    appSlug: "pagefly",
    appName: "PageFly Page Builder",
    category: "page_builder",
    domains: ["cdn.pagefly.io"],
    filePatterns: [
      /^snippets\/pagefly-.*\.liquid$/i,
      /^assets\/pagefly\..*\.(css|js)$/i,
      /^sections\/pf-.*\.liquid$/i,
      /^templates\/.*pagefly.*\.(liquid|json)$/i,
    ],
    contentPatterns: [
      {
        patternId: "pagefly-render",
        label: "PageFly header/main snippet render",
        regex: /\{%-?\s*(?:render|include)\s+['"]pagefly-(?:header|main-js|main-css|settings)['"][^%]*%\}/i,
        confidence: "high",
        matchType: "liquid_render",
        safeToAutoRemove: true,
      },
      {
        patternId: "pagefly-stylesheet",
        label: "PageFly stylesheet asset",
        regex: /['"]pagefly\.[^'"]+\.css['"]\s*\|\s*asset_url/i,
        confidence: "high",
        matchType: "stylesheet",
        safeToAutoRemove: true,
      },
    ],
  },
  {
    id: "sig-gempages",
    appSlug: "gempages",
    appName: "GemPages Landing Page Builder",
    category: "page_builder",
    domains: ["cdn.gempages.net", "d1um8515vdn9kb.cloudfront.net"],
    filePatterns: [
      /^snippets\/gem-.*\.liquid$/i,
      /^assets\/gem-.*\.(css|js)$/i,
    ],
    contentPatterns: [
      {
        patternId: "gempages-render",
        label: "GemPages header/footer Liquid render",
        regex: /\{%-?\s*(?:render|include)\s+['"]gem-(?:app-header-scripts|app-footer-scripts)['"][^%]*%\}/i,
        confidence: "high",
        matchType: "liquid_render",
        safeToAutoRemove: true,
      },
      {
        patternId: "gempages-comment",
        label: "GemPages marker comment",
        regex: /<!--\s*Gem_Page_Header_Script\s*-->/i,
        confidence: "high",
        matchType: "comment_marker",
        safeToAutoRemove: false,
      },
    ],
  },
  {
    id: "sig-hotjar",
    appSlug: "hotjar",
    appName: "Hotjar Heatmaps & Recordings",
    category: "analytics",
    domains: ["static.hotjar.com", "script.hotjar.com"],
    filePatterns: [
      /^snippets\/hotjar.*\.liquid$/i,
    ],
    contentPatterns: [
      {
        patternId: "hotjar-script",
        label: "Hotjar tracking script",
        regex: /static\.hotjar\.com\/c\/hotjar-/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: false,
      },
      {
        patternId: "hotjar-comment",
        label: "Hotjar tracking code comment",
        regex: /<!--\s*Hotjar Tracking Code/i,
        confidence: "high",
        matchType: "comment_marker",
        safeToAutoRemove: false,
      },
    ],
  },
  {
    id: "sig-lucky-orange",
    appSlug: "lucky-orange",
    appName: "Lucky Orange Heatmaps",
    category: "analytics",
    domains: ["tools.luckyorange.com", "d10lpsik1i8c69.cloudfront.net"],
    filePatterns: [
      /^snippets\/lucky-?orange.*\.liquid$/i,
    ],
    contentPatterns: [
      {
        patternId: "lucky-orange-script",
        label: "Lucky Orange script tag",
        regex: /<script[^>]+src=["'][^"']*luckyorange\.com[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
    ],
  },
  {
    id: "sig-reconvert",
    appSlug: "reconvert",
    appName: "ReConvert Upsell & Cross Sell",
    category: "upsell",
    domains: ["cdn.stilyoapps.com", "reconvert-cdn.com"],
    filePatterns: [
      /^snippets\/reconvert.*\.liquid$/i,
    ],
    contentPatterns: [
      {
        patternId: "reconvert-script",
        label: "ReConvert script tag",
        regex: /<script[^>]+src=["'][^"']*(?:reconvert-cdn\.com|stilyoapps\.com\/reconvert)[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
      {
        patternId: "reconvert-render",
        label: "ReConvert snippet render",
        regex: /\{%-?\s*(?:render|include)\s+['"]reconvert[^'"]*['"][^%]*%\}/i,
        confidence: "high",
        matchType: "liquid_render",
        safeToAutoRemove: true,
      },
    ],
  },
  {
    id: "sig-vitals",
    appSlug: "vitals",
    appName: "Vitals All-in-One Marketing",
    category: "upsell",
    domains: ["cdn.vitals.co", "cdn.getvitals.io"],
    filePatterns: [
      /^snippets\/vitals.*\.liquid$/i,
    ],
    contentPatterns: [
      {
        patternId: "vitals-script",
        label: "Vitals CDN script",
        regex: /<script[^>]+src=["'][^"']*(?:vitals\.co|getvitals\.io)[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
      {
        patternId: "vitals-render",
        label: "Vitals Liquid snippet render",
        regex: /\{%-?\s*(?:render|include)\s+['"]vitals[^'"]*['"][^%]*%\}/i,
        confidence: "high",
        matchType: "liquid_render",
        safeToAutoRemove: true,
      },
    ],
  },
  {
    id: "sig-tidio",
    appSlug: "tidio",
    appName: "Tidio Live Chat",
    category: "support",
    domains: ["code.tidio.co"],
    filePatterns: [
      /^snippets\/tidio.*\.liquid$/i,
    ],
    contentPatterns: [
      {
        patternId: "tidio-script",
        label: "Tidio live chat script",
        regex: /<script[^>]+src=["'][^"']*code\.tidio\.co[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
    ],
  },
  {
    id: "sig-omnisend",
    appSlug: "omnisend",
    appName: "Omnisend Email & SMS",
    category: "email_sms",
    domains: ["omnisnippet1.com", "cdn.omnisend.com"],
    filePatterns: [
      /^snippets\/omnisend.*\.liquid$/i,
    ],
    contentPatterns: [
      {
        patternId: "omnisend-script",
        label: "Omnisend snippet script",
        regex: /<script[^>]+src=["'][^"']*(?:omnisnippet1\.com|omnisend\.com)[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
      {
        patternId: "omnisend-global",
        label: "Omnisend window.omnisend global",
        regex: /\bwindow\.omnisend\s*=/,
        confidence: "high",
        matchType: "inline_global",
        safeToAutoRemove: false,
      },
    ],
  },
  {
    id: "sig-okendo",
    appSlug: "okendo",
    appName: "Okendo Reviews",
    category: "reviews",
    domains: ["cdn-static.okendo.io", "d3hw6dc1ow8pp2.cloudfront.net"],
    filePatterns: [
      /^snippets\/okendo-.*\.liquid$/i,
    ],
    contentPatterns: [
      {
        patternId: "okendo-render",
        label: "Okendo Liquid snippet render",
        regex: /\{%-?\s*(?:render|include)\s+['"]okendo-[^'"]*['"][^%]*%\}/i,
        confidence: "high",
        matchType: "liquid_render",
        safeToAutoRemove: true,
      },
      {
        patternId: "okendo-script",
        label: "Okendo CDN script",
        regex: /<script[^>]+src=["'][^"']*okendo\.io[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
    ],
  },
  {
    id: "sig-stamped",
    appSlug: "stamped",
    appName: "Stamped.io Reviews & Loyalty",
    category: "reviews",
    domains: ["cdn1.stamped.io", "cdn-stamped-io.azureedge.net"],
    filePatterns: [
      /^snippets\/stamped[-_].*\.liquid$/i,
    ],
    contentPatterns: [
      {
        patternId: "stamped-script",
        label: "Stamped.io widget script",
        regex: /<script[^>]+src=["'][^"']*stamped\.io[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
      {
        patternId: "stamped-widget",
        label: "Stamped.io review widget container",
        regex: /id=["']stamped-main-widget["']|class=["'][^"']*\bstamped-product-reviews-badge\b/i,
        confidence: "high",
        matchType: "dom_widget",
        safeToAutoRemove: false,
      },
    ],
  },
  {
    id: "sig-swym",
    appSlug: "swym",
    appName: "Swym Wishlist Plus",
    category: "wishlist",
    domains: ["swymstore-v3pro-01.swymrelay.com", "swymrelay.com"],
    filePatterns: [
      /^snippets\/swymSnippet\.liquid$/i,
      /^snippets\/swym-.*\.liquid$/i,
    ],
    contentPatterns: [
      {
        patternId: "swym-render",
        label: "Swym Wishlist snippet render",
        regex: /\{%-?\s*(?:render|include)\s+['"]swym[^'"]*['"][^%]*%\}/i,
        confidence: "high",
        matchType: "liquid_render",
        safeToAutoRemove: true,
      },
      {
        patternId: "swym-script",
        label: "Swym CDN script",
        regex: /<script[^>]+src=["'][^"']*swymrelay\.com[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
    ],
  },
  {
    id: "sig-attentive",
    appSlug: "attentive",
    appName: "Attentive SMS",
    category: "email_sms",
    domains: ["cdn.attn.tv"],
    filePatterns: [
      /^snippets\/attentive.*\.liquid$/i,
    ],
    contentPatterns: [
      {
        patternId: "attentive-script",
        label: "Attentive SMS tag script",
        regex: /<script[^>]+src=["'][^"']*cdn\.attn\.tv[^"']*["'][^>]*>/i,
        confidence: "high",
        matchType: "script_tag",
        safeToAutoRemove: true,
      },
    ],
  },
];

/**
 * Lookup an app signature by a script/asset URL or hostname.
 * Used both by heuristics (to avoid duplicate unknown-script findings) and Phase 2 PageSpeed attribution.
 */
export function findSignatureByDomain(hostname: string): AppSignature | undefined {
  const normalized = hostname.trim().toLowerCase();
  return APP_SIGNATURES.find((sig) =>
    sig.domains.some((d) => normalized === d || normalized.endsWith(`.${d}`)),
  );
}
