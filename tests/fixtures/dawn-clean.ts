import type { ThemeFile } from "~/lib/scanner";

/**
 * Clean first-party Shopify Dawn theme fixture.
 * Acceptance criteria: scanThemeFiles(DAWN_CLEAN_FIXTURE) MUST return 0 findings.
 */
export const DAWN_CLEAN_FIXTURE: ThemeFile[] = [
  {
    path: "layout/theme.liquid",
    content: `<!doctype html>
<html class="js" lang="{{ request.locale.iso_code }}">
  <head>
    <meta charset="utf-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <link rel="preconnect" href="https://cdn.shopify.com" crossorigin>
    <link rel="preconnect" href="https://fonts.shopifycdn.com" crossorigin>
    <title>{{ page_title }}</title>
    {% render 'meta-tags' %}
    <script src="{{ 'constants.js' | asset_url }}" defer="defer"></script>
    <script src="{{ 'pubsub.js' | asset_url }}" defer="defer"></script>
    <script src="{{ 'global.js' | asset_url }}" defer="defer"></script>
    {{ content_for_header }}
    {{ 'base.css' | asset_url | stylesheet_tag }}
    <script>
      if (Shopify.designMode) {
        document.documentElement.classList.add('shopify-design-mode');
      }
    </script>
  </head>
  <body class="gradient">
    <!-- Start of main layout -->
    {% sections 'header-group' %}
    <main id="MainContent" class="content-for-layout focus-none" role="main" tabindex="-1">
      {{ content_for_layout }}
    </main>
    {% sections 'footer-group' %}
    {% render 'cart-drawer' %}
    <script>
      window.shopUrl = '{{ request.origin }}';
      window.routes = {
        cart_add_url: '{{ routes.cart_add_url }}',
        cart_change_url: '{{ routes.cart_change_url }}',
        cart_update_url: '{{ routes.cart_update_url }}',
        predictive_search_url: '{{ routes.predictive_search_url }}'
      };
    </script>
  </body>
</html>`,
  },
  {
    path: "snippets/meta-tags.liquid",
    content: `<meta property="og:site_name" content="{{ shop.name }}">
<meta property="og:url" content="{{ canonical_url }}">
<meta property="og:title" content="{{ page_title | escape }}">
<meta property="og:type" content="website">`,
  },
  {
    path: "snippets/card-product.liquid",
    content: `<div class="card-wrapper product-card-wrapper underline-links-hover">
  <div class="card card--standard">
    <h3 class="card__heading">
      <a href="{{ card_product.url }}">{{ card_product.title | escape }}</a>
    </h3>
    {% render 'price', product: card_product %}
  </div>
</div>`,
  },
  {
    path: "snippets/price.liquid",
    content: `<div class="price">
  <span class="price-item price-item--regular">
    {{ product.price | money }}
  </span>
</div>`,
  },
  {
    path: "snippets/cart-drawer.liquid",
    content: `<cart-drawer class="drawer{% if cart == empty %} is-empty{% endif %}">
  <div id="CartDrawer" class="cart-drawer">
    <div class="drawer__header">
      <h2 class="drawer__heading">{{ 'sections.cart.title' | t }}</h2>
    </div>
  </div>
</cart-drawer>`,
  },
  {
    path: "sections/header.liquid",
    content: `<header class="header page-width">
  <a href="{{ routes.root_url }}" class="header__heading-link">
    <span class="h2">{{ shop.name }}</span>
  </a>
</header>
{% schema %}
{
  "name": "Header",
  "settings": []
}
{% endschema %}`,
  },
  {
    path: "sections/main-product.liquid",
    content: `<section class="page-width section-{{ section.id }}-padding" {{ block.shopify_attributes }}>
  <h1>{{ product.title | escape }}</h1>
  {% render 'price', product: product %}
  <div class="payment-icons">
    {% for type in shop.enabled_payment_types %}
      {{ type | payment_type_svg_tag: class: 'icon icon--full-color' }}
    {% endfor %}
  </div>
</section>`,
  },
  {
    path: "assets/global.js",
    content: `function getFocusableElements(container) {
  return Array.from(container.querySelectorAll('a[href], button:not([disabled])'));
}
window.Shopify = window.Shopify || {};`,
  },
  {
    path: "assets/base.css",
    content: `:root { --font-body-scale: 1.0; }
body { margin: 0; font-family: var(--font-body-family); }`,
  },
  {
    path: "config/settings_schema.json",
    content: `[{"name":"theme_info","theme_name":"Dawn","theme_version":"15.2.0","theme_author":"Shopify"}]`,
  },
];
