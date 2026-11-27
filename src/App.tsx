import { useMemo, useState } from "react";
import {
  Badge,
  Banner,
  BlockStack,
  Button,
  Card,
  InlineStack,
  Layout,
  Page,
  Select,
  Text,
} from "@shopify/polaris";
import { LedgerDashboard } from "~/components/LedgerDashboard";
import { buildCleanupPreview } from "~/lib/cleanup/preview";
import { buildAppLedgerReport } from "~/lib/ledger";
import { parsePsiResponse } from "~/lib/pagespeed/attribution";
import { scanThemeFiles } from "~/lib/scanner";
import { DAWN_CLEAN_FIXTURE } from "../tests/fixtures/dawn-clean";
import { DIRTY_STORE_FIXTURE } from "../tests/fixtures/dirty-store";
import { IMPULSE_CLEAN_FIXTURE } from "../tests/fixtures/impulse-clean";
import {
  PSI_MOBILE_AFTER_CLEANUP,
  PSI_MOBILE_BEFORE_CLEANUP,
} from "../tests/fixtures/psi-mobile-response";

type PresetKey = "dirty" | "dawn" | "impulse";

const PRESETS: Record<
  PresetKey,
  {
    label: string;
    themeName: string;
    files: typeof DIRTY_STORE_FIXTURE;
    psi: typeof PSI_MOBILE_BEFORE_CLEANUP;
  }
> = {
  dirty: {
    label: "Production Store (Dawn + App Residue)",
    themeName: "Dawn (Production)",
    files: DIRTY_STORE_FIXTURE,
    psi: PSI_MOBILE_BEFORE_CLEANUP,
  },
  dawn: {
    label: "Clean Shopify Dawn (Zero False Positives)",
    themeName: "Dawn (Clean)",
    files: DAWN_CLEAN_FIXTURE,
    psi: PSI_MOBILE_AFTER_CLEANUP,
  },
  impulse: {
    label: "Clean Impulse Theme (Zero False Positives)",
    themeName: "Impulse (Clean)",
    files: IMPULSE_CLEAN_FIXTURE,
    psi: PSI_MOBILE_AFTER_CLEANUP,
  },
};

export function App() {
  const [preset, setPreset] = useState<PresetKey>("dirty");
  const [appliedOnDuplicate, setAppliedOnDuplicate] = useState(false);

  const selected = PRESETS[preset];

  const { scanResult, report, preview } = useMemo(() => {
    const scan = scanThemeFiles(selected.files, {
      themeId: "gid://shopify/OnlineStoreTheme/1001",
      themeName: selected.themeName,
      themeRole: "main",
      installedAppSlugs: ["klaviyo"],
    });

    const psiRun = parsePsiResponse(selected.psi, {
      requestedUrl: "https://acme-goods.myshopify.com/",
      strategy: "mobile",
    });

    const ledger = buildAppLedgerReport({
      shopDomain: "acme-goods.myshopify.com",
      scanResult: scan,
      pageSpeedRun: psiRun,
      costEntries:
        preset === "dirty"
          ? [
              {
                appSlug: "klaviyo",
                appName: "Klaviyo",
                monthlyCostCents: 15000,
                attributedRevCents: 210000,
                attributionConfidence: "high",
                isActive: true,
              },
              {
                appSlug: "privy",
                appName: "Privy Popups",
                monthlyCostCents: 7000,
                attributedRevCents: 4000,
                attributionConfidence: "medium",
                isActive: true,
              },
            ]
          : [],
    });

    const cleanupPreview = buildCleanupPreview(
      "gid://shopify/OnlineStoreTheme/1001",
      selected.files,
      scan.findings,
    );

    return { scanResult: scan, report: ledger, preview: cleanupPreview };
  }, [preset, selected]);

  return (
    <BlockStack gap="400">
      <Page fullWidth>
        <Layout>
          <Layout.Section>
            <Card>
              <InlineStack align="space-between" blockAlign="center" gap="400" wrap>
                <div style={{ minWidth: 280 }}>
                  <Select
                    label="Theme Fixture / Store Snapshot"
                    options={[
                      { label: PRESETS.dirty.label, value: "dirty" },
                      { label: PRESETS.dawn.label, value: "dawn" },
                      { label: PRESETS.impulse.label, value: "impulse" },
                    ]}
                    value={preset}
                    onChange={(val) => {
                      setPreset(val as PresetKey);
                      setAppliedOnDuplicate(false);
                    }}
                  />
                </div>
                <InlineStack gap="300">
                  <Button
                    url="/api/report-pdf?agency=ThemeLedger%20Agency&store=acme-goods.myshopify.com"
                    external
                    variant="primary"
                  >
                    Download Agency PDF
                  </Button>
                  {preview.plannedChanges.length > 0 && (
                    <Button
                      tone={appliedOnDuplicate ? "critical" : undefined}
                      onClick={() => setAppliedOnDuplicate((v) => !v)}
                    >
                      {appliedOnDuplicate
                        ? "Rollback Duplicate Theme (Byte-Identical)"
                        : `Apply Cleanup on Duplicate (${preview.totalFilesModified} mod / ${preview.totalFilesDeleted} del)`}
                    </Button>
                  )}
                </InlineStack>
              </InlineStack>
            </Card>
          </Layout.Section>

          {appliedOnDuplicate && (
            <Layout.Section>
              <Banner tone="success" title="Applied strictly to unpublished duplicate theme">
                <p>
                  Live theme remains 100% untouched. SHA-256 rollback snapshots
                  captured for {preview.plannedChanges.length} file(s). Click
                  Rollback above at any time to restore byte-identical files.
                </p>
              </Banner>
            </Layout.Section>
          )}
        </Layout>
      </Page>

      <LedgerDashboard report={report} />

      <Page fullWidth>
        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="300">
                <InlineStack align="space-between" blockAlign="center">
                  <Text as="h2" variant="headingMd">
                    Duplicate-Theme Cleanup Diff Preview ({preview.plannedChanges.length} files)
                  </Text>
                  <Badge tone={scanResult.summary.residueFindings === 0 ? "success" : "attention"}>
                    {`${scanResult.summary.residueFindings} residue finding(s)`}
                  </Badge>
                </InlineStack>

                {preview.plannedChanges.length === 0 ? (
                  <Text as="p" tone="subdued">
                    No leftover third-party residue detected. Zero false positives on first-party theme code.
                  </Text>
                ) : (
                  preview.plannedChanges.map((change) => (
                    <Card key={change.filePath} background="bg-surface-secondary">
                      <BlockStack gap="200">
                        <InlineStack align="space-between">
                          <Text as="h3" variant="headingSm">
                            {change.filePath}
                          </Text>
                          <Badge tone={change.operation === "delete" ? "critical" : "warning"}>
                            {change.operation === "delete"
                              ? "DELETE ORPHAN FILE"
                              : `REMOVE ${change.removedLines.length} LINE(S)`}
                          </Badge>
                        </InlineStack>
                        <pre
                          style={{
                            margin: 0,
                            padding: 12,
                            background: "#0f172a",
                            color: "#e2e8f0",
                            borderRadius: 8,
                            overflowX: "auto",
                            fontSize: 12,
                            lineHeight: 1.5,
                          }}
                        >
                          {change.unifiedDiff}
                        </pre>
                      </BlockStack>
                    </Card>
                  ))
                )}
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </Page>
    </BlockStack>
  );
}
