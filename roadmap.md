# Current tasks

- [ ] Synchronize NOC analytics names with User Management by permanent user ID, including open details and fresh PDF/Excel exports; preserve archive and 50/50 scoring.
- [ ] Add filtered Excel ranking, productivity details, and incident recap; verify real-data exports and desktop/mobile custom filters.

- [x] Add admin-only Settings Data Management for Eviden NOC: filtered selection, detail, controlled bulk/single deletion, private-file cleanup, durable audit; 14 tests passed, real Admin desktop/mobile flow verified with temporary evaluations, related rows/files removed and unselected evaluation preserved.

- [x] Match Team NOC Custom to the existing Ranking User NOC calendar with direct range selection, identical sizing and dropdown; desktop calendar and real-data ranking verified, 13 analytics tests passed.
- [ ] Complete range-change/mobile browser verification for Team NOC Custom; blocked by the preview remaining in route loading on subsequent checks (no runtime error reported).

- [x] Update NOC user ranking to normalized 50% Created + 50% Resolved scoring, new performance categories, score-only ordering, detailed user history, and consistent real-data charts; 13 rule tests and signed-in desktop/mobile UI checks passed.

- [x] Differentiate 🔭 SURVEILLANCE parsing and schedules for FTTH AKSES (customer-only, 2-hour completion/interval) versus FEEDER/BACKBONE/DISTRIBUSI (full description, 4-hour completion/interval), with category-specific settings and updated examples; 11 rule tests and authenticated exact-example, override, Edit/Copy/Reset, and responsive checks passed.

- [x] Make every page tab bar wrap instead of scrolling horizontally so no tab is hidden; verified all tabs visible at 1110px on Report, Incident Management, and Settings, plus Generate/Copy on 🔭 SURVEILLANCE.

- [x] Keep Status Distribution counts, percentages, chart, summary, and drill-down synchronized with the live List Incident data for all calendar filters, including inserts, status changes, and deletes.

- [x] Align Status Distribution chart, summary, and details with live incidents for Today, This Week, This Month, and All; verified actual counts, percentages, and details in the signed-in UI, with boundary and live-change regression tests in UTC and WIB.

- [x] Reorder the FEEDER constraint list by device group (FAT, PORT, OLT, UPE, LINK, traffic, other) and verify the dropdown order.
- [x] Add OLT BAD RX SEGMEN and UPE BAD RX SEGMEN FEEDER constraints, destination fields, edit restoration, and verify supplied examples.

- [x] Add FULL TRAFFIC SEGMENT and FULL TRAFFIC FEEDER options, creation/edit fields, and verify example output.

- [x] Fix GitHub deployment dependency installation and validate workflow syntax locally.
- [x] Re-run the CI-equivalent steps locally on Node 22 (npm ci + npm run build + verify dist/index.html) — all passed; repo synced at the fixed commit.
- [x] Stop failed GitHub runs when Pages is not enabled (skip with notice)
- [x] Enable GitHub Pages — owner enabled it and deployment succeeded in the prior conversation.

- [x] Put Menu in the third mobile navigation slot and User in the fifth, restore header logos, and retain Report in the drawer.

- [x] Remove the three upper-left mobile elements, space header actions without overlap, and use one bottom Menu button.

- [x] Show feature/function update announcements beside Activity in the header.
- [x] Rename Activity to ♻️ Activity and the FDT, UPE, BNG list headings and tabs.
- [x] Format each BLAST Incident Pending as an individual dated ticket block with its team and full incident details.
- [x] Connect Google Search Console in the new workspace.
- [x] Analitik Incident + Team NOC performance (KPI, charts, ranking, user detail, PDF) on a permanent incident archive; 6 rule tests and signed-in UI/PDF check passed.
