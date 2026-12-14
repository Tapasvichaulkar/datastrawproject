import {
  Employee, Holiday, Leave, RosterEntry,
  buildContext, monthDates, weekday,
} from "@/components/rostercoverage";

interface ExportData {
  month: string;
  entries: RosterEntry[];
  employees: Employee[];
  leaves: Leave[];
  holidays: Holiday[];
}

// One row per employee, one column per day
function buildRows({ month, entries, employees, leaves, holidays }: ExportData) {
  const ctx = buildContext({ entries, employees, leaves, holidays, assignments: [], rules: [] });
  const dates = monthDates(month);

  const rows = employees
    .filter((emp) => dates.some((d) => ctx.entryOf(emp._id, d)))
    .map((emp) => [
      emp.name,
      ...dates.map((d) => {
        const leave = ctx.leaveOf(emp._id, d);
        if (leave) return `${leave.type} leave`;

        const shift = ctx.entryOf(emp._id, d)?.shift;
        if (shift && shift !== "OFF") return ctx.holidayOf(d) ? `${shift} (+1 comp-off)` : shift;
        if (emp.weeklyOffs?.includes(weekday(d))) return "Week off";
        return ctx.holidayOf(d)?.name ?? "";
      }),
    ]);

  return [["Employee", ...dates], ...rows];
}

// Stops spreadsheet apps from running a cell as a formula
const safe = (value: string) => (/^[=+\-@]/.test(value) ? `'${value}` : value);

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportCSV(data: ExportData) {
  const csv = buildRows(data)
    .map((row) => row.map((v) => `"${safe(v).replace(/"/g, '""')}"`).join(","))
    .join("\r\n");

  download(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }), `roster-${data.month}.csv`);
}

export async function exportExcel(data: ExportData) {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(`Roster ${data.month}`, {
    views: [{ state: "frozen", xSplit: 1, ySplit: 1 }],
  });

  sheet.addRows(buildRows(data).map((row) => row.map(safe)));
  sheet.getRow(1).font = { bold: true };
  sheet.columns.forEach((column, i) => (column.width = i === 0 ? 24 : 14));

  const buffer = await book.xlsx.writeBuffer();
  download(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    `roster-${data.month}.xlsx`
  );
}

// Copies the roster and opens a new Google Sheet to paste into
export async function copyForGoogleSheets(data: ExportData) {
  const text = buildRows(data)
    .map((row) => row.map((v) => safe(v).replace(/[\t\r\n]/g, " ")).join("\t"))
    .join("\n");

  await navigator.clipboard.writeText(text);
  window.open("https://sheets.new", "_blank", "noopener");
}