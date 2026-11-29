import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { buildPeriod, previousPeriod, rankUsers, synchronizeNocNames, type ArchivedIncident, type HandlingEvent } from "./nocAnalytics";
import { buildNocReport } from "./nocReport";
import { createNocWorkbook } from "@/components/noc/nocExcel";

const now = new Date(2026, 10, 29);
const period = buildPeriod("custom", new Date(2026, 10, 20), new Date(2026, 10, 21));
const incident = (changes: Partial<ArchivedIncident> = {}): ArchivedIncident => ({
  ticketId: "A", constraint: "LINK LOSS", category: "RITEL", serpo: "SERPO A", status: "Resolved", description: "",
  createdAt: new Date(2026, 10, 20, 8).toISOString(), createdByUserId: "u1", createdByName: "Nama Lama",
  resolvedAt: new Date(2026, 10, 20, 10).toISOString(), resolvedByUserId: "u1", resolvedByName: "Nama Sebelumnya", reopenCount: 0, ...changes,
});
const profiles = [{ user_id: "u1", display_name: "Nama Terbaru", email: "user@example.com" }];
const event: HandlingEvent = { ticketId: "A", userId: "u1", userName: "Nama Lama", at: new Date(2026, 10, 20, 9).toISOString() };

describe("NOC master user identity", () => {
  it("updates creator, resolver and handler names without modifying archive records or ranking scores", () => {
    const original = [incident(), incident({ ticketId: "B", createdByName: "Nama Kedua" })];
    const before = rankUsers(original, [event], period, now);
    const renamed = synchronizeNocNames(original, [event], profiles);
    const after = rankUsers(renamed.incidents, renamed.handling, period, now);
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ key: "u1", name: "Nama Terbaru", created: 2, handled: 1, resolved: 2, score: 100, tier: "Excellent" });
    expect(after[0].score).toBe(before[0].score);
    expect(renamed.incidents[0]).toMatchObject({ createdByName: "Nama Terbaru", resolvedByName: "Nama Terbaru", ticketId: "A" });
    expect(renamed.handling[0].userName).toBe("Nama Terbaru");
    expect(original[0].createdByName).toBe("Nama Lama");
    expect(event.userName).toBe("Nama Lama");
  });
  it("never merges different permanent user IDs with identical names", () => {
    const data = synchronizeNocNames([incident(), incident({ ticketId: "B", createdByUserId: "u2", resolvedByUserId: "u2" })], [],
      [...profiles, { ...profiles[0], user_id: "u2" }]);
    expect(rankUsers(data.incidents, [], period, now).map((u) => u.key).sort()).toEqual(["u1", "u2"]);
  });
  it("keeps historical fallback for missing profiles without inferring identity from names", () => {
    const data = synchronizeNocNames([incident({ createdByUserId: null }), incident({ ticketId: "B", createdByUserId: "deleted" })], [], profiles);
    expect(data.incidents.map((i) => i.createdByName)).toEqual(["Nama Lama", "Nama Lama"]);
    const emptyName = synchronizeNocNames([incident()], [], [{ ...profiles[0], display_name: null }]);
    expect(emptyName.incidents[0].createdByName).toBe("user");
  });
});

describe("NOC filtered reports", () => {
  const data = synchronizeNocNames([
    incident(), incident({ ticketId: "OTHER", serpo: "SERPO B", createdByUserId: "u2", resolvedByUserId: "u2" }),
    incident({ ticketId: "OUTSIDE", createdAt: new Date(2026, 9, 1).toISOString(), resolvedAt: new Date(2026, 9, 2).toISOString() }),
  ], [event], profiles);
  const users = rankUsers(data.incidents, data.handling, period, now);
  const report = buildNocReport(data.incidents, data.handling, users, period, previousPeriod(period), { user: "u1", team: "serpo a" }, now);
  it("applies active custom dates, user and team to ranking and incident recap", () => {
    expect(report.users.map((u) => u.key)).toEqual(["u1"]);
    expect(report.incidents.map((i) => i.ticketId)).toEqual(["A"]);
    expect(report.kpis.created).toBe(1);
    expect(report.productivity.reduce((sum, d) => sum + d.created, 0)).toBe(1);
    expect(report.productivity.reduce((sum, d) => sum + d.handled, 0)).toBe(1);
    expect(report.productivity.reduce((sum, d) => sum + d.resolved, 0)).toBe(1);
    expect(report.users[0].score).toBe(users.find((u) => u.key === "u1")?.score);
  });
  it("exports three sheets using current names, permanent IDs and the 50/50 formula", () => {
    const wb = createNocWorkbook(report);
    const result = XLSX.read(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }), { type: "buffer" });
    expect(result.SheetNames).toEqual(["Ranking User NOC", "Detail Produktivitas", "Rekap Incident"]);
    expect(result.Sheets["Ranking User NOC"].B8.v).toBe("u1");
    expect(result.Sheets["Ranking User NOC"].C8.v).toBe("Nama Terbaru");
    expect(result.Sheets["Ranking User NOC"].J8.f).toBe("ROUND(H8*$F$5+I8*$H$5,0)");
    expect(result.Sheets["Ranking User NOC"].F5.v).toBe(0.5);
    expect(result.Sheets["Ranking User NOC"].H5.v).toBe(0.5);
    expect(result.Sheets["Detail Produktivitas"].C8.v).toBe("Nama Terbaru");
    expect(result.Sheets["Rekap Incident"].I8.v).toBe("Nama Terbaru");
    expect(result.Sheets["Rekap Incident"].L8.v).toBe("Nama Terbaru");
    expect(result.Sheets["Rekap Incident"].A8.v).toBe("A");
    expect(result.Sheets["Rekap Incident"].A9).toBeUndefined();
    expect(result.Sheets["Rekap Incident"].M8.v).toBe(2);
  });
  it("keeps period-wide normalization maxima when only one user is exported", () => {
    const list = [incident(), ...["B", "C"].map((ticketId) => incident({ ticketId, createdByUserId: "u2", resolvedByUserId: "u2" }))];
    const ranked = rankUsers(list, [], period, now);
    const filtered = buildNocReport(list, [], ranked, period, previousPeriod(period), { user: "u1", team: "" }, now);
    expect(filtered.maxCreated).toBe(2);
    expect(filtered.maxResolved).toBe(2);
    expect(filtered.users[0].score).toBe(50);
    expect(createNocWorkbook(filtered).Sheets["Ranking User NOC"].J8.v).toBe(50);
  });
  it("returns no rows when active filters do not match", () => {
    const empty = buildNocReport(data.incidents, data.handling, users, period, previousPeriod(period), { user: "u1", team: "missing" }, now);
    expect(empty.users).toEqual([]);
    expect(empty.incidents).toEqual([]);
    expect(empty.productivity).toEqual([]);
  });
});