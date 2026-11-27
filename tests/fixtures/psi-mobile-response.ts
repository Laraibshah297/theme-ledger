import type { RawPsiResponse } from "~/lib/pagespeed";

/**
 * Realistic mobile Google PageSpeed Insights v5 response for a Shopify storefront
 * BEFORE cleanup (Klaviyo + leftover Judge.me + leftover Gorgias + unknown 3rd-party + Shopify CDN).
 */
export const PSI_MOBILE_BEFORE_CLEANUP: RawPsiResponse = {
  id: "https://acme-goods.myshopify.com/",
  analysisUTCTimestamp: "2026-11-28T00:00:00.000Z",
  lighthouseResult: {
    requestedUrl: "https://acme-goods.myshopify.com/",
    finalUrl: "https://acme-goods.myshopify.com/",
    categories: {
      performance: { score: 0.54 },
    },
    audits: {
      "largest-contentful-paint": { numericValue: 3820.4 },
      "total-blocking-time": { numericValue: 640.2 },
      "cumulative-layout-shift": { numericValue: 0.0842 },
      "first-contentful-paint": { numericValue: 1940.0 },
      "network-requests": {
        details: {
          items: [
            {
              url: "https://acme-goods.myshopify.com/cdn/shop/t/1/assets/global.js",
              resourceType: "Script",
              transferSize: 18_400,
            },
            {
              url: "https://cdn.shopify.com/shopifycloud/checkout-web/assets/runtime.js",
              resourceType: "Script",
              transferSize: 42_000,
            },
            {
              url: "https://static.klaviyo.com/onsite/js/klaviyo.js?company_id=AbCdEf",
              resourceType: "Script",
              transferSize: 96_500,
            },
            {
              url: "https://cdn.judge.me/shopify_v2.js",
              resourceType: "Script",
              transferSize: 64_200,
            },
            {
              url: "https://config.gorgias.chat/gorgias-chat-bundle-loader.js",
              resourceType: "Script",
              transferSize: 148_000,
            },
            {
              url: "https://cdn.unknown-upsell-app.example/loader.js",
              resourceType: "Script",
              transferSize: 55_000,
            },
            {
              // Non-script asset — must be excluded from script bytes
              url: "https://cdn.shopify.com/s/files/1/hero.webp",
              resourceType: "Image",
              transferSize: 210_000,
            },
          ],
        },
      },
      "bootup-time": {
        details: {
          items: [
            {
              url: "https://acme-goods.myshopify.com/cdn/shop/t/1/assets/global.js",
              total: 45,
            },
            {
              url: "https://static.klaviyo.com/onsite/js/klaviyo.js?company_id=AbCdEf",
              total: 260,
            },
            {
              url: "https://cdn.judge.me/shopify_v2.js",
              total: 180,
            },
            {
              url: "https://config.gorgias.chat/gorgias-chat-bundle-loader.js",
              total: 410,
            },
            {
              url: "https://cdn.unknown-upsell-app.example/loader.js",
              total: 120,
            },
          ],
        },
      },
      "third-party-summary": {
        details: {
          items: [
            {
              entity: "Gorgias",
              subItems: {
                items: [
                  {
                    url: "https://config.gorgias.chat/gorgias-chat-bundle-loader.js",
                    transferSize: 148_000,
                    blockingTime: 290,
                    mainThreadTime: 410,
                  },
                ],
              },
            },
            {
              entity: "Klaviyo",
              subItems: {
                items: [
                  {
                    url: "https://static.klaviyo.com/onsite/js/klaviyo.js?company_id=AbCdEf",
                    transferSize: 96_500,
                    blockingTime: 140,
                    mainThreadTime: 260,
                  },
                ],
              },
            },
            {
              entity: "Judge.me",
              subItems: {
                items: [
                  {
                    url: "https://cdn.judge.me/shopify_v2.js",
                    transferSize: 64_200,
                    blockingTime: 95,
                    mainThreadTime: 180,
                  },
                ],
              },
            },
            {
              entity: "Unknown",
              subItems: {
                items: [
                  {
                    url: "https://cdn.unknown-upsell-app.example/loader.js",
                    transferSize: 55_000,
                    blockingTime: 65,
                    mainThreadTime: 120,
                  },
                ],
              },
            },
          ],
        },
      },
    },
  },
};

/**
 * Realistic mobile PSI v5 response AFTER cleaning leftover Judge.me & Gorgias scripts
 * on a duplicate theme preview.
 */
export const PSI_MOBILE_AFTER_CLEANUP: RawPsiResponse = {
  id: "https://acme-goods.myshopify.com/?preview_theme_id=9999",
  analysisUTCTimestamp: "2026-11-28T01:00:00.000Z",
  lighthouseResult: {
    requestedUrl: "https://acme-goods.myshopify.com/?preview_theme_id=9999",
    finalUrl: "https://acme-goods.myshopify.com/?preview_theme_id=9999",
    categories: {
      performance: { score: 0.78 },
    },
    audits: {
      "largest-contentful-paint": { numericValue: 2610.0 },
      "total-blocking-time": { numericValue: 230.0 },
      "cumulative-layout-shift": { numericValue: 0.041 },
      "first-contentful-paint": { numericValue: 1480.0 },
      "network-requests": {
        details: {
          items: [
            {
              url: "https://acme-goods.myshopify.com/cdn/shop/t/1/assets/global.js",
              resourceType: "Script",
              transferSize: 18_400,
            },
            {
              url: "https://cdn.shopify.com/shopifycloud/checkout-web/assets/runtime.js",
              resourceType: "Script",
              transferSize: 42_000,
            },
            {
              url: "https://static.klaviyo.com/onsite/js/klaviyo.js?company_id=AbCdEf",
              resourceType: "Script",
              transferSize: 96_500,
            },
            {
              url: "https://cdn.unknown-upsell-app.example/loader.js",
              resourceType: "Script",
              transferSize: 55_000,
            },
          ],
        },
      },
      "bootup-time": {
        details: {
          items: [
            {
              url: "https://acme-goods.myshopify.com/cdn/shop/t/1/assets/global.js",
              total: 42,
            },
            {
              url: "https://static.klaviyo.com/onsite/js/klaviyo.js?company_id=AbCdEf",
              total: 250,
            },
            {
              url: "https://cdn.unknown-upsell-app.example/loader.js",
              total: 118,
            },
          ],
        },
      },
      "third-party-summary": {
        details: {
          items: [
            {
              entity: "Klaviyo",
              subItems: {
                items: [
                  {
                    url: "https://static.klaviyo.com/onsite/js/klaviyo.js?company_id=AbCdEf",
                    transferSize: 96_500,
                    blockingTime: 135,
                    mainThreadTime: 250,
                  },
                ],
              },
            },
            {
              entity: "Unknown",
              subItems: {
                items: [
                  {
                    url: "https://cdn.unknown-upsell-app.example/loader.js",
                    transferSize: 55_000,
                    blockingTime: 62,
                    mainThreadTime: 118,
                  },
                ],
              },
            },
          ],
        },
      },
    },
  },
};
