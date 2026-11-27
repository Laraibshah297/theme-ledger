import {
  Badge,
  Banner,
  BlockStack,
  Card,
  IndexTable,
  InlineGrid,
  Layout,
  Page,
  Text,
} from "@shopify/polaris";
import type { LedgerReportData, LedgerVerdict } from "~/lib/ledger";

function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function verdictTone(
  verdict: LedgerVerdict,
): "critical" | "warning" | "attention" | "success" | "info" {
  switch (verdict) {
    case "remove_residue":
      return "critical";
    case "review_roi":
      return "warning";
    case "review_speed_cost":
      return "attention";
    case "healthy":
      return "success";
    case "unattributed":
      return "info";
  }
}

function verdictLabel(verdict: LedgerVerdict): string {
  switch (verdict) {
    case "remove_residue":
      return "Remove residue";
    case "review_roi":
      return "Low ROI";
    case "review_speed_cost":
      return "Heavy speed cost";
    case "healthy":
      return "Healthy";
    case "unattributed":
      return "Needs attribution";
  }
}

export interface LedgerDashboardProps {
  report: LedgerReportData;
}

/**
 * Polaris App ROI & Speed Ledger view.
 * Renders directly from the canonical LedgerReportData shared with the Agency PDF generator.
 */
export function LedgerDashboard({ report }: LedgerDashboardProps) {
  return (
    <Page
      title="ThemeLedger — App ROI & Speed Ledger"
      subtitle={`${report.shopDomain} • Theme: ${report.themeName}`}
    >
      <Layout>
        <Layout.Section>
          <Banner tone="info" title="Duplicate-theme safety enabled">
            <p>
              ThemeLedger never edits your live theme directly. All residue
              cleanups run on an unpublished duplicate theme with a diff preview
              and one-click byte-identical rollback.
            </p>
          </Banner>
        </Layout.Section>

        <Layout.Section>
          <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="400">
            <Card>
              <BlockStack gap="100">
                <Text as="h2" variant="headingSm" tone="subdued">
                  Mobile Speed Score
                </Text>
                <Text as="p" variant="headingLg">
                  {report.mobilePerformanceScore !== null
                    ? `${report.mobilePerformanceScore} / 100`
                    : "Not scanned"}
                </Text>
              </BlockStack>
            </Card>

            <Card>
              <BlockStack gap="100">
                <Text as="h2" variant="headingSm" tone="subdued">
                  Monthly App Spend
                </Text>
                <Text as="p" variant="headingLg">
                  {formatUsd(report.totals.totalMonthlyCostCents)}/mo
                </Text>
              </BlockStack>
            </Card>

            <Card>
              <BlockStack gap="100">
                <Text as="h2" variant="headingSm" tone="subdued">
                  3rd-Party Blocking Time
                </Text>
                <Text as="p" variant="headingLg">
                  {report.totals.totalThirdPartyBlockingMs} ms
                </Text>
              </BlockStack>
            </Card>

            <Card>
              <BlockStack gap="100">
                <Text as="h2" variant="headingSm" tone="subdued">
                  Leftover Residue Findings
                </Text>
                <Text as="p" variant="headingLg">
                  {report.totals.residueFindingsCount}
                </Text>
              </BlockStack>
            </Card>
          </InlineGrid>
        </Layout.Section>

        <Layout.Section>
          <Card padding="0">
            <IndexTable
              resourceName={{ singular: "app", plural: "apps" }}
              itemCount={report.rows.length}
              selectable={false}
              headings={[
                { title: "App" },
                { title: "Monthly Cost" },
                { title: "Attributed Rev (Confidence)" },
                { title: "Speed Cost" },
                { title: "Residue" },
                { title: "Verdict" },
              ]}
            >
              {report.rows.map((row, idx) => (
                <IndexTable.Row id={row.appSlug} key={row.appSlug} position={idx}>
                  <IndexTable.Cell>
                    <Text as="span" variant="bodyMd" fontWeight="semibold">
                      {row.appName}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    {formatUsd(row.monthlyCostCents)}
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    {row.attributedRevCents !== null
                      ? `${formatUsd(row.attributedRevCents)} (${row.attributionConfidence})`
                      : "Unattributed"}
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    {`${Math.round(row.transferBytes / 1024)} KB / ${row.blockingTimeMs} ms`}
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    {row.residueFindingsCount}
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Badge tone={verdictTone(row.verdict)}>
                      {verdictLabel(row.verdict)}
                    </Badge>
                  </IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
