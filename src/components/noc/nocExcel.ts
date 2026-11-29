import * as XLSX from "xlsx";
import { toLocalDateStr } from "@/lib/dateUtils";
import type { NocReport } from "@/lib/nocReport";

const numberFormat = '#,##0;(#,##0);"-"';
const metadata = (d: NocReport, title: string) => [
  [title], ["Periode", d.period.label],
  ["Filter User", d.filter.user === "all" ? "Semua user" : d.users.find((u) => u.key === d.filter.user)?.name || d.filter.user, "Filter Tim", d.filter.team || "Semua tim"],
  ["Sumber", "User Management & arsip incident", "Dibuat", new Date().toLocaleString("id-ID")],
];

export function createNocWorkbook(d: NocReport) {
  const wb = XLSX.utils.book_new();
  const append = (name: string, rows: (string | number | Date)[][], widths: number[]) => {
    const sheet = XLSX.utils.aoa_to_sheet(rows, { dateNF: "dd/mm/yyyy hh:mm" });
    sheet["!cols"] = widths.map((wch) => ({ wch }));
    sheet["!autofilter"] = { ref: `A7:${XLSX.utils.encode_col(widths.length - 1)}${Math.max(7, rows.length)}` };
    for (const key of Object.keys(sheet)) {
      if (!key.startsWith("!") && sheet[key].t === "n" && !sheet[key].z) sheet[key].z = numberFormat;
    }
    XLSX.utils.book_append_sheet(wb, sheet, name);
    return sheet;
  };

  const ranking = append("Ranking User NOC", [
    ...metadata(d, "ICONRITEL — Ranking User NOC"),
    ["Max Created", d.maxCreated, "Max Resolved", d.maxResolved, "Bobot Created", 0.5, "Bobot Resolved", 0.5], [],
    ["Ranking", "User ID", "Nama User", "Created", "Resolved", "Outstanding", "Rate (%)", "Nilai Created", "Nilai Resolved", "Skor", "Kategori", "Workload"],
    ...d.users.map((u, i) => [i + 1, u.key, u.name, u.created, u.resolved, u.outstanding, u.resolutionRate, u.createdScore, u.resolvedScore, u.score, u.tier,
      u.workload]),
  ], [10, 38, 30, 12, 12, 14, 12, 15, 15, 12, 24, 14]);
  d.users.forEach((u, index) => {
    const row = index + 8;
    ranking[`G${row}`] = { t: "n", f: `IFERROR(ROUND(E${row}/L${row}*100,0),0)`, v: u.resolutionRate, z: numberFormat };
    ranking[`H${row}`] = { t: "n", f: `ROUND(D${row}/$B$5*100,0)`, v: u.createdScore, z: numberFormat };
    ranking[`I${row}`] = { t: "n", f: `ROUND(E${row}/$D$5*100,0)`, v: u.resolvedScore, z: numberFormat };
    ranking[`J${row}`] = { t: "n", f: `ROUND(H${row}*$F$5+I${row}*$H$5,0)`, v: u.score, z: numberFormat };
    ranking[`K${row}`] = { t: "s", f: `IF(J${row}>=90,"Excellent",IF(J${row}>=80,"Very Good",IF(J${row}>=70,"Good",IF(J${row}>=60,"Average","Needs Improvement"))))`, v: u.tier };
  });
  ranking.F5.z = "0%"; ranking.H5.z = "0%";

  const detail = append("Detail Produktivitas", [
    ...metadata(d, "ICONRITEL — Detail Produktivitas"), [], [],
    ["Tanggal (WIB)", "User ID", "Nama User", "Created", "Handled", "Resolved", "Total Aktivitas"],
    ...d.productivity.map((r) => [toLocalDateStr(r.date), r.userId, r.name, r.created, r.handled, r.resolved, 0]),
  ], [18, 38, 30, 12, 12, 12, 18]);
  d.productivity.forEach((r, index) => {
    const row = index + 8;
    detail[`G${row}`] = { t: "n", f: `SUM(D${row}:F${row})`, v: r.created + r.handled + r.resolved, z: numberFormat };
  });

  const recap = append("Rekap Incident", [
    ...metadata(d, "ICONRITEL — Rekap Incident"), [], [],
    ["ID Incident", "Type", "Kategori", "Customer / Hostname", "Tim", "Status", "Created At (WIB)", "Created User ID", "Created By", "Resolved User ID", "Resolved At (WIB)", "Resolved By", "Durasi (jam)", "Reopen", "Deskripsi"],
    ...d.incidents.map((i) => [i.ticketId, i.constraint, i.category, i.customer || i.hostname || "-", i.serpo, i.status,
      new Date(i.createdAt), i.createdByUserId || "", i.createdByName || "-", i.resolvedByUserId || "",
      i.resolvedAt ? new Date(i.resolvedAt) : "", i.resolvedByName || "-", "", i.reopenCount, i.description]),
  ], [22, 26, 16, 38, 26, 16, 23, 38, 30, 38, 23, 30, 16, 10, 70]);
  d.incidents.forEach((i, index) => {
    const row = index + 8;
    recap[`M${row}`] = { t: i.resolvedAt ? "n" : "s", f: `IF(K${row}="","",MAX(0,(K${row}-G${row})*24))`,
      v: i.resolvedAt ? Math.max(0, (new Date(i.resolvedAt).getTime() - new Date(i.createdAt).getTime()) / 3600000) : "", z: '0.0;(0.0);"-"' };
  });
  wb.Workbook = { CalcPr: { calcMode: "auto" } } as XLSX.WorkBook["Workbook"];
  return wb;
}

export function exportNocExcel(d: NocReport) {
  XLSX.writeFile(createNocWorkbook(d), `laporan_noc_${d.period.kind}_${toLocalDateStr(d.period.start)}.xlsx`);
}