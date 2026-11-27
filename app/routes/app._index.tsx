import { LedgerDashboard } from "~/components/LedgerDashboard";
import type { LedgerReportData } from "~/lib/ledger";

export interface AppIndexLoaderData {
  report: LedgerReportData;
}

export default function AppIndexRoute({
  loaderData,
}: {
  loaderData: AppIndexLoaderData;
}) {
  return <LedgerDashboard report={loaderData.report} />;
}
