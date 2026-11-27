import { describe, expect, it } from "vitest";
import {
  isFirstPartyDomain,
  isFirstPartyFile,
  isProtectedShopifyCoreLine,
  scanThemeFiles,
} from "~/lib/scanner";
import { DAWN_CLEAN_FIXTURE } from "../fixtures/dawn-clean";
import { IMPULSE_CLEAN_FIXTURE } from "../fixtures/impulse-clean";

describe("Zero false positives on first-party theme fixtures", () => {
  it("reports ZERO findings on clean Shopify Dawn theme", () => {
    const result = scanThemeFiles(DAWN_CLEAN_FIXTURE, {
      themeId: "gid://shopify/OnlineStoreTheme/1001",
      themeName: "Dawn",
      themeRole: "main",
    });

    expect(result.summary.filesScanned).toBe(DAWN_CLEAN_FIXTURE.length);
    expect(result.findings).toEqual([]);
    expect(result.summary.totalFindings).toBe(0);
    expect(result.summary.residueFindings).toBe(0);
  });

  it("reports ZERO findings on clean Impulse-like premium theme (including referenced custom snippet)", () => {
    const result = scanThemeFiles(IMPULSE_CLEAN_FIXTURE, {
      themeId: "gid://shopify/OnlineStoreTheme/1002",
      themeName: "Impulse",
      themeRole: "main",
    });

    expect(result.summary.filesScanned).toBe(IMPULSE_CLEAN_FIXTURE.length);
    expect(result.findings).toEqual([]);
    expect(result.summary.totalFindings).toBe(0);
  });

  it("never flags protected Shopify core directives or first-party CDN scripts", () => {
    const edgeCaseTheme = [
      {
        path: "layout/theme.liquid",
        content: [
          `{{ content_for_header }}`,
          `{{ content_for_layout }}`,
          `<script src="https://cdn.shopify.com/shopifycloud/checkout-web/assets/runtime.js" defer></script>`,
          `<script src="https://cdn.shopifycloud.com/shop-js/modules/client.init-shop-cart-sync.js" defer></script>`,
          `<script src="//cdn.shopify.com/s/files/1/0000/0001/t/1/assets/global.js"></script>`,
          `{{ type | payment_type_svg_tag: class: 'icon' }}`,
          `<!-- Start of main navigation -->`,
          `<!-- Begin product gallery -->`,
        ].join("\n"),
      },
    ];

    const result = scanThemeFiles(edgeCaseTheme);
    expect(result.findings).toEqual([]);
  });

  it("identifies first-party domains, files, and protected core lines accurately", () => {
    expect(isFirstPartyDomain("https://cdn.shopify.com/s/files/x.js")).toBe(true);
    expect(isFirstPartyDomain("https://fonts.shopifycdn.com/inter.woff2")).toBe(true);
    expect(isFirstPartyDomain("https://static.klaviyo.com/onsite/js/klaviyo.js")).toBe(false);

    expect(isFirstPartyFile("layout/theme.liquid")).toBe(true);
    expect(isFirstPartyFile("snippets/card-product.liquid")).toBe(true);
    expect(isFirstPartyFile("assets/vendor-scripts-v11.js")).toBe(true);
    expect(isFirstPartyFile("snippets/judgeme_core.liquid")).toBe(false);

    expect(isProtectedShopifyCoreLine("  {{ content_for_header }}")).toBe(true);
    expect(isProtectedShopifyCoreLine("  {{ content_for_layout }}")).toBe(true);
    expect(isProtectedShopifyCoreLine("<script src='https://cdn.judge.me/shopify_v2.js'></script>")).toBe(false);
  });
});
