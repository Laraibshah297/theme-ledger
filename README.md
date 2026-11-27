# ThemeLedger

**App ROI, Speed Cost, and Safe Theme Residue Ledger for Shopify.**

ThemeLedger answers the merchant's real question: *"Which of my apps is costing me speed and money, and is it worth it?"* — while safely cleaning leftover code from uninstalled apps **strictly on an unpublished duplicate theme** with a unified diff preview and byte-identical rollback.

## Core Safety Invariants
1. **Never edit the live theme directly.** Both the cleanup engine and theme adapter reject writes/deletes when `theme.role === "main"` or `duplicateThemeId === sourceThemeId`.
2. **Evidence on every finding.** Every finding carries a confidence level (`high`, `medium`, `low`), file path, 1-based line number, matched signature, and code snippet.
3. **Zero false positives on first-party code.** Shopify core directives (`content_for_header`, `content_for_layout`, `Shopify.*`, `payment_type_svg_tag`), Shopify CDN domains, and standard Dawn/Impulse theme files are protected.
4. **Byte-identical rollback.** SHA-256 verified snapshots restore every modified/deleted file (including `\r\n` vs `\n` line endings) on rollback.
5. **UI / PDF data parity.** Both the Polaris dashboard and `pdfkit` Agency PDF report render from the same canonical `LedgerReportData` structure.

## Completed Phases (1–6)
- **Phase 1 — Signature Library & Residue Scanner** (`app/lib/scanner/`): 21 Shopify app signatures, first-party allowlist, heuristic detector, Dawn/Impulse/dirty fixtures, zero false positives.
- **Phase 2 — PageSpeed Insights Runner & Script Attribution** (`app/lib/pagespeed/`): Mobile PSI v5 client, per-app script bytes + blocking time attribution, daily/per-minute quota guard, `Retry-After` backoff, history store, and before/after delta comparison.
- **Phase 3 — Duplicate-Theme Cleanup & Rollback** (`app/lib/cleanup/`): Unified diff preview, duplicate-only apply, live-theme & first-party guards, SHA-256 verified byte-identical rollback.
- **Phase 4 — App Cost Ledger & Polaris UI** (`app/lib/ledger/`, `app/components/LedgerDashboard.tsx`, `app/routes/app._index.tsx`): Monthly cost + attributed revenue CSV importer, ROI & speed-cost verdicts, Polaris dashboard.
- **Phase 5 — Regression Alerts & White-Label Agency PDF** (`app/lib/alerts/`, `app/lib/reports/`): Mobile score/TBT/LCP regression watch with suspected app attribution + `pdfkit` white-label PDF generator.
- **Phase 6 — Billing, Privacy Webhooks, E2E, CI & Deploy** (`app/lib/billing/`, `app/routes/webhooks.*.tsx`, `.github/workflows/ci.yml`, `Dockerfile`): Free / \$19 Monitoring / \$79 Agency (10 stores) + \$149 One-Time Cleanup Service, GDPR & uninstall webhooks with timing-safe HMAC verification, full E2E test suite.

## Commands
```bash
npm install
npx prisma generate
npm run typecheck
npm test
```
