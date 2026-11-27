import type { ThemeFile } from "~/lib/scanner";

/**
 * Clean Impulse-like premium Shopify OS 2.0 theme fixture (including a referenced
 * custom merchant snippet, vendor-scripts bundle, and Shopify CDN fonts).
 * Acceptance criteria: scanThemeFiles(IMPULSE_CLEAN_FIXTURE) MUST return 0 findings.
 */
export const IMPULSE_CLEAN_FIXTURE: ThemeFile[] = [
  {
    path: "layout/theme.liquid",
    content: `<!doctype html>
<html class="no-js" lang="{{ request.locale.iso_code }}" dir="{{ settings.text_direction }}">
<head>
  <meta charset="utf-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge,chrome=1">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <link rel="preconnect" href="https://cdn.shopify.com" crossorigin>
  <link rel="preconnect" href="https://fonts.shopifycdn.com" crossorigin>
  <link rel="preconnect" href="https://fonts.googleapis.com" crossorigin>
  <title>{{ page_title }}</title>
  {%- render 'social-meta-tags' -%}
  {%- render 'font-face' -%}
  {{ 'theme.css' | asset_url | stylesheet_tag: preload: true }}
  {%- render 'css-variables' -%}
  <script>
    document.documentElement.className = document.documentElement.className.replace('no-js', 'js');
    window.theme = window.theme || {};
    theme.routes = {
      home: "{{ routes.root_url }}",
      cart: "{{ routes.cart_url | append: '.js' }}"
    };
  </script>
  <script src="{{ 'vendor-scripts-v11.js' | asset_url | split: '?' | first }}" defer="defer"></script>
  <script src="{{ 'theme.js' | asset_url }}" defer="defer"></script>
  {{ content_for_header }}
</head>
<body class="template-{{ template | replace: '.', ' ' | truncatewords: 1, '' | handle }}">
  <!-- Header navigation wrapper -->
  {%- sections 'header-group' -%}
  {%- render 'custom-brand-banner' -%}
  <main class="main-content" id="MainContent">
    {{ content_for_layout }}
  </main>
  {%- sections 'footer-group' -%}
</body>
</html>`,
  },
  {
    path: "snippets/social-meta-tags.liquid",
    content: `<meta property="og:title" content="{{ page_title | escape }}">
<meta property="og:site_name" content="{{ shop.name }}">`,
  },
  {
    path: "snippets/font-face.liquid",
    content: `{%- assign header_font = settings.type_header_font_family -%}
<style>
  {{ header_font | font_face: font_display: 'swap' }}
</style>`,
  },
  {
    path: "snippets/css-variables.liquid",
    content: `<style>
  :root {
    --colorBody: {{ settings.color_body_bg | default: "#ffffff" }};
    --colorTextBody: {{ settings.color_body_text | default: "#1c1d1d" }};
  }
</style>`,
  },
  {
    path: "snippets/product-grid-item.liquid",
    content: `<div class="grid__item grid-product">
  <a href="{{ product.url }}" class="grid-product__link">
    <div class="grid-product__title">{{ product.title }}</div>
    <div class="grid-product__price">{{ product.price | money }}</div>
  </a>
</div>`,
  },
  {
    path: "snippets/custom-brand-banner.liquid",
    content: `<div class="custom-brand-banner">
  <p>Free shipping on orders over $75</p>
</div>`,
  },
  {
    path: "sections/header.liquid",
    content: `<header class="site-header" data-section-id="{{ section.id }}">
  <div class="page-width">
    <a href="{{ routes.root_url }}" class="site-header__logo-link">{{ shop.name }}</a>
  </div>
</header>`,
  },
  {
    path: "sections/product-template.liquid",
    content: `<div class="product-section" data-section-id="{{ section.id }}">
  <h1 class="h2 product-single__title">{{ product.title }}</h1>
  <script type="application/ld+json">
    { "@context": "https://schema.org/", "@type": "Product", "name": {{ product.title | json }} }
  </script>
</div>`,
  },
  {
    path: "assets/vendor-scripts-v11.js",
    content: `/* Impulse bundled vendor utilities: Flickity, Photoswipe, Lazysizes */
window.theme = window.theme || {};`,
  },
  {
    path: "assets/theme.js",
    content: `window.theme = window.theme || {};
theme.init = function() { return true; };`,
  },
];
