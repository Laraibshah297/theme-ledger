export type PlanTier = "FREE" | "MONITORING" | "AGENCY";

export type BillingFeature =
  | "residue_scan"
  | "manual_pagespeed"
  | "scheduled_monitoring"
  | "regression_alerts"
  | "duplicate_theme_cleanup"
  | "app_cost_ledger"
  | "agency_pdf_report"
  | "multi_store_dashboard";

export interface PlanDefinition {
  tier: PlanTier;
  name: string;
  monthlyPriceUsd: number;
  maxStores: number;
  trialDays: number;
  features: readonly BillingFeature[];
}

export const BILLING_PLANS: Record<PlanTier, PlanDefinition> = {
  FREE: {
    tier: "FREE",
    name: "Free Scan",
    monthlyPriceUsd: 0,
    maxStores: 1,
    trialDays: 0,
    features: ["residue_scan", "manual_pagespeed", "app_cost_ledger"],
  },
  MONITORING: {
    tier: "MONITORING",
    name: "ThemeLedger Monitoring",
    monthlyPriceUsd: 19,
    maxStores: 1,
    trialDays: 7,
    features: [
      "residue_scan",
      "manual_pagespeed",
      "scheduled_monitoring",
      "regression_alerts",
      "duplicate_theme_cleanup",
      "app_cost_ledger",
    ],
  },
  AGENCY: {
    tier: "AGENCY",
    name: "ThemeLedger Agency (10 Stores)",
    monthlyPriceUsd: 79,
    maxStores: 10,
    trialDays: 7,
    features: [
      "residue_scan",
      "manual_pagespeed",
      "scheduled_monitoring",
      "regression_alerts",
      "duplicate_theme_cleanup",
      "app_cost_ledger",
      "agency_pdf_report",
      "multi_store_dashboard",
    ],
  },
};

export const ONE_TIME_CLEANUP_SERVICE = {
  sku: "CLEANUP_ONE_TIME",
  name: "ThemeLedger One-Time Safe Cleanup Service",
  priceUsd: 149,
} as const;

export function canUseFeature(tier: PlanTier, feature: BillingFeature): boolean {
  return BILLING_PLANS[tier].features.includes(feature);
}

export const APP_SUBSCRIPTION_CREATE_MUTATION = `#graphql
  mutation ThemeLedgerCreateSubscription(
    $name: String!
    $returnUrl: URL!
    $price: Decimal!
    $trialDays: Int!
    $test: Boolean!
  ) {
    appSubscriptionCreate(
      name: $name
      returnUrl: $returnUrl
      trialDays: $trialDays
      test: $test
      lineItems: [
        {
          plan: {
            appRecurringPricingDetails: {
              price: { amount: $price, currencyCode: USD }
              interval: EVERY_30_DAYS
            }
          }
        }
      ]
    ) {
      userErrors {
        field
        message
      }
      confirmationUrl
      appSubscription {
        id
        status
      }
    }
  }
`;

export const APP_PURCHASE_ONE_TIME_MUTATION = `#graphql
  mutation ThemeLedgerOneTimeCleanup(
    $name: String!
    $returnUrl: URL!
    $price: Decimal!
    $test: Boolean!
  ) {
    appPurchaseOneTimeCreate(
      name: $name
      returnUrl: $returnUrl
      price: { amount: $price, currencyCode: USD }
      test: $test
    ) {
      userErrors {
        field
        message
      }
      confirmationUrl
      appPurchaseOneTime {
        id
        status
      }
    }
  }
`;

export function buildSubscriptionVariables(
  tier: Exclude<PlanTier, "FREE">,
  returnUrl: string,
  testMode = process.env.NODE_ENV !== "production",
) {
  const plan = BILLING_PLANS[tier];
  return {
    name: plan.name,
    returnUrl,
    price: plan.monthlyPriceUsd.toFixed(2),
    trialDays: plan.trialDays,
    test: testMode,
  };
}

export function buildOneTimeCleanupVariables(
  returnUrl: string,
  testMode = process.env.NODE_ENV !== "production",
) {
  return {
    name: ONE_TIME_CLEANUP_SERVICE.name,
    returnUrl,
    price: ONE_TIME_CLEANUP_SERVICE.priceUsd.toFixed(2),
    test: testMode,
  };
}
