"use client";

import { useMemo, useState } from "react";
import {
  Assignment, Employee, Holiday, Leave, Ref, RosterEntry, Unit, WorkingRule,
  buildContext, idOf, monthDates, nameOf, weekday,
} from "@/components/rostercoverage";

type View = "company" | "pod" | "brand" | "process" | "employee";
const VIEWS: View[] = ["company", "pod", "brand", "process", "employee"];
const SHIFTS = ["Morning", "Afternoon", "Night", "General", "OFF"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DOW_MON_FIRST = [1, 2, 3, 4, 5, 6, 0];

interface Props {
  month: string;
  entries: RosterEntry[];
  employees: Employee[];
  assignments: Assignment[];
  leaves: Leave[];
  rules: WorkingRule[];
  holidays?: Holiday[];
  compOffs?: Record<string, { earned: number; used: number; balance: number }>;
  // Call PATCH /rosters/:id/entries here, then refresh entries.
  onSave: (change: {
    employee: string; date: string; shift: string;
    brand?: string; process?: string; pod?: string;
  }) => Promise<void>;
}

type Kind =
  | "Morning" | "Afternoon" | "Night" | "General"
  | "WO" | "LV" | "CO" | "HOL" | "OFF";

const KINDS: Record<Kind, { short: string; label: string; style: string }> = {
  Morning: { short: "M", label: "Morning", style: "bg-sky-500 text-white shadow-sm shadow-sky-500/30" },
  Afternoon: { short: "A", label: "Afternoon", style: "bg-amber-500 text-white shadow-sm shadow-amber-500/30" },
  General: { short: "G", label: "General", style: "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30" },
  Night: { short: "N", label: "Night", style: "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30" },
  WO: { short: "WO", label: "Week off", style: "bg-slate-200/80 text-slate-600" },
  LV: { short: "LV", label: "Leave", style: "bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-300" },
  CO: { short: "CO", label: "Comp-off", style: "bg-fuchsia-50 text-fuchsia-600 ring-1 ring-inset ring-fuchsia-300" },
  HOL: { short: "PH", label: "Public holiday", style: "bg-violet-100 text-violet-600" },
  OFF: { short: "–", label: "Day off", style: "bg-slate-100 text-slate-400" },
};

const offDaysText = (days?: number[]) =>
  days?.length ? days.map((d) => DOW[d]).join(", ") : "not set";

// Names (lowercase) to hide from the calendar.
const HIDDEN_NAMES = ["nikhil pawar"];

const todayISO = () => new Date().toISOString().slice(0, 10);

export default function RosterCalendar({
  month, entries: entriesAll, employees: employeesAll, assignments: assignmentsAll,
  leaves: leavesAll, rules, holidays = [], compOffs = {}, onSave,
}: Props) {
  // Hidden people are removed from every list before anything is calculated.
  const hidden = useMemo(
    () => new Set(
      employeesAll
        .filter((e) => HIDDEN_NAMES.includes(e.name.trim().toLowerCase()))
        .map((e) => e._id)
    ),
    [employeesAll]
  );
  const employees = useMemo(() => employeesAll.filter((e) => !hidden.has(e._id)), [employeesAll, hidden]);
  const assignments = useMemo(() => assignmentsAll.filter((a) => !hidden.has(idOf(a.employee))), [assignmentsAll, hidden]);
  const entries = useMemo(() => entriesAll.filter((x) => !hidden.has(idOf(x.employee))), [entriesAll, hidden]);
  const leaves = useMemo(() => leavesAll.filter((l) => !hidden.has(idOf(l.employee))), [leavesAll, hidden]);

  const [view, setView] = useState<View>("company");
  const [filter, setFilter] = useState("");
  const [cell, setCell] = useState<{ empId: string; date: string } | null>(null);
  const [gap, setGap] = useState<{ unit: Unit; date: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");

  const dates = useMemo(() => monthDates(month), [month]);
  const ctx = useMemo(
    () => buildContext({ entries, employees, assignments, leaves, rules, holidays }),
    [entries, employees, assignments, leaves, rules, holidays]
  );

  // Dropdown choices for the current view.
  const options = useMemo(() => {
    const map = new Map<string, string>();
    const add = (ref: Ref) => idOf(ref) && map.set(idOf(ref), nameOf(ref));
    if (view === "pod") {
      employees.forEach((e) => add(e.pod));
      assignments.forEach((a) => add(a.pod));
    }
    if (view === "brand") assignments.forEach((a) => add(a.brand));
    if (view === "process") assignments.forEach((a) => add(a.process));
    if (view === "employee") employees.forEach((e) => map.set(e._id, e.name));
    return [...map].sort((a, b) => a[1].localeCompare(b[1]));
  }, [view, employees, assignments]);

  const selected = options.some(([id]) => id === filter) ? filter : options[0]?.[0] ?? "";

  const units = ctx.units.filter((u) => {
    if (view === "brand") return u.brandId === selected;
    if (view === "process") return u.processId === selected;
    if (view === "company") return true;
    return assignments.some(
      (a) =>
        idOf(a.brand) === u.brandId &&
        idOf(a.process) === u.processId &&
        (view === "employee"
          ? idOf(a.employee) === selected
          : idOf(a.pod) === selected ||
            idOf(employees.find((e) => e._id === idOf(a.employee))?.pod) === selected)
    );
  });

  const people = employees.filter((e) => {
    if (view === "company") return true;
    if (view === "employee") return e._id === selected;
    const own = assignments.filter((a) => idOf(a.employee) === e._id && a.active !== false);
    if (view === "pod") return idOf(e.pod) === selected || own.some((a) => idOf(a.pod) === selected);
    const field = view === "brand" ? "brand" : "process";
    return (
      own.some((a) => idOf(a[field]) === selected) ||
      entries.some((x) => idOf(x.employee) === e._id && idOf(x[field]) === selected)
    );
  });

  // Lux staff: only Sundays and public holidays are off, every other day is a working day.
  const luxIds = useMemo(() => {
    const set = new Set<string>();
    assignments.forEach((a) => {
      if (a.active !== false && /lux/i.test(`${nameOf(a.brand)} ${nameOf(a.process)}`)) {
        set.add(idOf(a.employee));
      }
    });
    return set;
  }, [assignments]);
  const isLux = (empId: string) => luxIds.has(empId);

  // Shift to use when filling a blank day: first allowed shift of the employee's process.
  const defaultShift = (empId: string, date: string) => {
    const i = dates.indexOf(date);
    const worked = (d: string) => {
      const e = ctx.entryOf(empId, d);
      return e && e.shift !== "OFF" ? e.shift : undefined;
    };
    for (let j = i - 1; j >= 0; j--) { const sh = worked(dates[j]); if (sh) return sh; }
    for (let j = i + 1; j < dates.length; j++) { const sh = worked(dates[j]); if (sh) return sh; }
    const a = ctx.assignmentsOf(empId, date)[0];
    const rule = a
      ? ctx.units.find((u) => u.key === `${idOf(a.brand)}|${idOf(a.process)}`)?.rule
      : undefined;
    return rule?.allowedShifts?.[0] ?? "General";
  };

  // Lux: Sunday and public holidays off, all other days working.
  // Everyone else: days off come from weekly offs, leave and holidays; Sundays with no shift show as week off.
  const cellInfo = (emp: Employee, date: string) => {
    const entry = ctx.entryOf(emp._id, date);
    const leave = ctx.leaveOf(emp._id, date);
    const holiday = ctx.holidayOf(date);
    const sunday = weekday(date) === 0;
    const lux = isLux(emp._id);
    const weeklyOff = !lux && !!emp.weeklyOffs?.includes(weekday(date));
    const working = !!entry && entry.shift !== "OFF";
    const shiftKind = (): Kind =>
      entry && entry.shift in KINDS ? (entry.shift as Kind) : "General";
    const base = { clash: false, plus: false, weekOff: false, blank: false };
    // Closed for this employee: Sunday or holiday, and one of their processes is off then
    const closed =
      (!!holiday || sunday) &&
      (lux ||
        ctx.assignmentsOf(emp._id, date).some((a) => {
          const rule = ctx.units.find((u) => u.key === `${idOf(a.brand)}|${idOf(a.process)}`)?.rule;
          return rule?.operatesOnHolidays === false && !rule.workingDays.includes(0);
        }));

    if (leave) {
      const kind: Kind = leave.type.toLowerCase() === "comp-off" ? "CO" : "LV";
      return { ...base, kind, clash: working, title: `${leave.type} leave` };
    }

    if (lux) {
      if (holiday || sunday) {
        const label = holiday ? holiday.name : "Sunday";
        if (working) {
          return { ...base, kind: shiftKind(), title: `${entry!.shift} shift on ${label}` };
        }
        return { ...base, kind: (holiday ? "HOL" : "WO") as Kind, title: `${label} off` };
      }
      if (working) return { ...base, kind: shiftKind(), title: `${entry!.shift} shift` };
      const sh = defaultShift(emp._id, date);
      return { ...base, kind: (sh in KINDS ? sh : "General") as Kind, blank: true, title: `${sh} shift, not saved yet` };
    }

    if (working) {
      const title = [
        `${entry!.shift} shift`,
        holiday && `worked ${holiday.name}, earns 1 comp-off`,
        weeklyOff && "this is their week off",
        closed && "closed day, set this to OFF",
      ].filter(Boolean).join(" · ");
      return { ...base, kind: shiftKind(), clash: weeklyOff || closed, plus: !!holiday, title };
    }
    if (weeklyOff) return { ...base, kind: "WO" as Kind, weekOff: true, title: "Week off" };
    if (holiday) return { ...base, kind: "HOL" as Kind, title: holiday.name };
    if (closed || sunday) return { ...base, kind: "WO" as Kind, title: "Sunday off" };
    const sh = defaultShift(emp._id, date);
    return { ...base, kind: (sh in KINDS ? sh : "General") as Kind, blank: true, title: `${sh} shift, not saved yet` };
  };

  const totals = (emp: Employee) => {
    const t = { work: 0, wo: 0, leave: 0, co: 0, uns: 0 };
    dates.forEach((d) => {
      const { kind, blank } = cellInfo(emp, d);
      if (blank) { t.uns++; t.work++; }
      else if (kind === "WO") t.wo++;
      else if (kind === "LV") t.leave++;
      else if (kind === "CO") t.co++;
      else if (kind !== "OFF" && kind !== "HOL") t.work++;
    });
    return t;
  };

  const clashes = people.reduce(
    (sum, emp) => sum + dates.filter((d) => cellInfo(emp, d).clash).length,
    0
  );

  const unscheduled = people.flatMap((emp) =>
    dates.filter((d) => cellInfo(emp, d).blank).map((date) => ({ emp, date }))
  );

  const gaps = units.flatMap((unit) =>
    dates
      .map((date) => ({ unit, date, ...ctx.coverage(unit, date) }))
      .filter((g) => g.short > 0)
  );

  // Week-off load: how many people are on their week off each day, and per weekday.
  const woLimit = Math.max(2, Math.ceil(people.length / 5));
  const woByDate: Record<string, number> = {};
  dates.forEach((d) => {
    woByDate[d] = people.filter((e) => cellInfo(e, d).weekOff).length;
  });
  const woByWeekday = DOW.map((_, i) => people.filter((e) => !isLux(e._id) && e.weeklyOffs?.includes(i)).length);
  const stackedDays = DOW_MON_FIRST.filter((i) => woByWeekday[i] > woLimit);
  const missingOffs = people.filter((e) => !isLux(e._id) && (e.weeklyOffs?.length ?? 0) !== 2).length;

  const save = async (empId: string, date: string, shift: string, unit?: Unit) => {
    const current = ctx.entryOf(empId, date);
    const own = ctx.assignmentsOf(empId, date)[0];
    setSaving(true);
    setError("");
    try {
      await onSave({
        employee: empId,
        date,
        shift,
        brand: unit?.brandId ?? (idOf(current?.brand ?? own?.brand) || undefined),
        process: unit?.processId ?? (idOf(current?.process ?? own?.process) || undefined),
        pod: idOf(current?.pod ?? own?.pod) || undefined,
      });
      setCell(null);
      setGap(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the change");
    } finally {
      setSaving(false);
    }
  };

  const fillUnscheduled = async () => {
    const todo = unscheduled;
    if (!todo.length) return;
    setSaving(true);
    setError("");
    setProgress({ done: 0, total: todo.length });
    try {
      for (let i = 0; i < todo.length; i++) {
        const { emp, date } = todo[i];
        const own = ctx.assignmentsOf(emp._id, date)[0];
        const current = ctx.entryOf(emp._id, date);
        await onSave({
          employee: emp._id,
          date,
          shift: defaultShift(emp._id, date),
          brand: idOf(current?.brand ?? own?.brand) || undefined,
          process: idOf(current?.process ?? own?.process) || undefined,
          pod: idOf(current?.pod ?? own?.pod) || undefined,
        });
        setProgress({ done: i + 1, total: todo.length });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Stopped before every day was filled");
    } finally {
      setSaving(false);
      setProgress(null);
    }
  };

  const today = todayISO();
  const isWeekend = (d: string) => [0, 6].includes(weekday(d));

  const headCell = "border-b border-slate-100 px-0.5 py-1.5 text-center";
  const bodyCell = "border-b border-slate-50 px-0.5 py-1 text-center";
  const sticky =
    "sticky left-0 z-10 min-w-64 border-b border-r border-slate-100 bg-white px-4 py-2.5 text-left";

  const tile = (emp: Employee, date: string, big = false) => {
    const info = cellInfo(emp, date);
    const k = KINDS[info.kind];
    const active = cell?.empId === emp._id && cell.date === date;
    return (
      <button
        title={info.title}
        onClick={() => { setCell({ empId: emp._id, date }); setGap(null); }}
        className={[
          "relative rounded-lg font-semibold transition duration-150 hover:-translate-y-0.5",
          k.style,
          info.blank ? "opacity-70" : "",
          info.clash ? "ring-2 ring-red-500 ring-offset-1" : "",
          active ? "outline outline-2 outline-offset-2 outline-slate-900" : "",
          big ? "w-full px-1 py-2 text-[11px]" : "h-8 w-8 text-[11px]",
        ].join(" ")}
      >
        {big ? k.label : k.short}
        {info.plus && (
          <span className="absolute -right-1 -top-1 rounded-full bg-fuchsia-600 px-1 text-[9px] text-white">+1</span>
        )}
      </button>
    );
  };

  const person = (emp: Employee) => {
    const t = totals(emp);
    const comp = compOffs[emp._id];
    const lux = isLux(emp._id);
    const offOk = lux || (emp.weeklyOffs?.length ?? 0) === 2;
    return (
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">
          {emp.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-slate-900">{emp.name}</div>
          <div className={offOk ? "text-slate-500" : "font-semibold text-amber-600"}>
            {lux ? "Off: Sundays and public holidays" : `Week off: ${offDaysText(emp.weeklyOffs)}`}
          </div>
          <div className="mt-1 flex flex-wrap gap-1">
            <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-emerald-700">{t.work} work</span>
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-600">{t.wo} WO</span>
            {t.uns > 0 && (
              <span className="rounded-md bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-700">{t.uns} to save</span>
            )}
            {t.leave > 0 && <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-rose-700">{t.leave} leave</span>}
            {t.co > 0 && <span className="rounded-md bg-fuchsia-50 px-1.5 py-0.5 text-fuchsia-700">{t.co} comp-off taken</span>}
            {comp && (
              <span
                title={`Earned ${comp.earned}, used ${comp.used}`}
                className={`rounded-md px-1.5 py-0.5 ${comp.balance < 0 ? "bg-red-100 text-red-700" : "bg-violet-50 text-violet-700"}`}
              >
                {comp.balance} comp-off left
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  const employeeOnly = view === "employee" ? people[0] : undefined;
  const leading = (weekday(dates[0]) + 6) % 7; // blank boxes before the 1st, week starts Monday
  const cellEmp = cell ? employees.find((e) => e._id === cell.empId) : undefined;
  const cellShift = cell ? ctx.entryOf(cell.empId, cell.date)?.shift : undefined;

  const stat = (label: string, value: number | string, tone: "ok" | "bad" | "warn") => {
    const tones = {
      ok: "border-emerald-200 bg-emerald-50 text-emerald-700",
      bad: "border-red-200 bg-red-50 text-red-700",
      warn: "border-amber-200 bg-amber-50 text-amber-700",
    };
    return (
      <div className={`flex min-w-36 flex-1 items-baseline justify-between gap-3 rounded-xl border px-4 py-3 ${tones[tone]}`}>
        <span className="font-medium">{label}</span>
        <span className="text-xl font-bold tabular-nums">{value}</span>
      </div>
    );
  };

  return (
    <div className="space-y-4 text-xs text-slate-700">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
          {VIEWS.map((v) => (
            <button
              key={v}
              onClick={() => { setView(v); setFilter(""); setCell(null); setGap(null); }}
              className={`rounded-lg px-3.5 py-1.5 font-semibold capitalize transition ${
                view === v ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
        {view !== "company" && (
          <select
            value={selected}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20"
          >
            {options.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        )}
        {unscheduled.length > 0 && (
          <button
            disabled={saving}
            onClick={fillUnscheduled}
            className="ml-auto rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white shadow-sm transition hover:bg-slate-700 disabled:opacity-60"
          >
            {progress
              ? `Saving ${progress.done} of ${progress.total}…`
              : `Save ${unscheduled.length} assigned days`}
          </button>
        )}
      </div>

      {/* Summary */}
      <div className="flex flex-wrap gap-3">
        {stat("Coverage gaps", gaps.length, gaps.length ? "bad" : "ok")}
        {stat("Days to save", unscheduled.length, unscheduled.length ? "warn" : "ok")}
        {stat("Week-off or leave conflicts", clashes, clashes ? "bad" : "ok")}
        {stat("Stacked week-off days", stackedDays.length, stackedDays.length ? "warn" : "ok")}
      </div>

      {/* Week-off spread */}
      {view !== "employee" && people.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <b className="text-sm text-slate-900">Week offs by weekday</b>
            <span className="text-slate-500">
              More than {woLimit} people on the same day leaves too few to cover it
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {DOW_MON_FIRST.map((i) => {
              const n = woByWeekday[i];
              const over = n > woLimit;
              return (
                <div
                  key={i}
                  className={`rounded-xl border px-2 py-2 text-center ${
                    over ? "border-red-200 bg-red-50 text-red-700" : "border-slate-100 bg-slate-50 text-slate-600"
                  }`}
                >
                  <div className="font-medium">{DOW[i]}</div>
                  <div className="text-lg font-bold tabular-nums">{n}</div>
                </div>
              );
            })}
          </div>
          {missingOffs > 0 && (
            <p className="mt-2 text-amber-700">
              {missingOffs} {missingOffs === 1 ? "person does" : "people do"} not have exactly 2 week offs set.
            </p>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {(Object.keys(KINDS) as Kind[]).map((key) => (
          <span key={key} className="flex items-center gap-1.5 text-slate-600">
            <span className={`inline-flex h-5 w-6 items-center justify-center rounded-md text-[10px] font-semibold ${KINDS[key].style}`}>
              {KINDS[key].short}
            </span>
            {KINDS[key].label}
          </span>
        ))}
        <span className="text-slate-500">+1 comp-off earned. Red ring is a conflict.</span>
      </div>

      {clashes > 0 && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-800">
          {clashes} shifts fall on a week off, leave or closed day (red ring). If you changed week offs or leave, click Generate again.
        </p>
      )}

      {error && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">{error}</p>}

      {/* Cell editor */}
      {cell && cellEmp && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="mr-2">
            <div className="text-sm font-semibold text-slate-900">{cellEmp.name}</div>
            <div className="text-slate-500">
              {cell.date} · {isLux(cellEmp._id) ? "Off: Sundays and public holidays" : `Week off: ${offDaysText(cellEmp.weeklyOffs)}`}
            </div>
          </div>
          {SHIFTS.map((s) => {
            const on = cellShift === s;
            return (
              <button
                key={s}
                disabled={saving}
                onClick={() => save(cell.empId, cell.date, s)}
                className={`rounded-lg px-3 py-1.5 font-semibold transition hover:-translate-y-0.5 disabled:opacity-50 ${
                  KINDS[s as Kind]?.style ?? KINDS.OFF.style
                } ${on ? "outline outline-2 outline-offset-2 outline-slate-900" : ""}`}
              >
                {s === "OFF" ? "Day off" : s}
              </button>
            );
          })}
          <button onClick={() => setCell(null)} className="ml-auto rounded-lg px-3 py-1.5 font-medium text-slate-500 hover:bg-slate-100">
            Close
          </button>
        </div>
      )}

      {/* Gap helper */}
      {gap && (
        <div className="space-y-2 rounded-2xl border border-red-200 bg-red-50/70 p-4">
          <div className="flex items-center">
            <b className="text-sm text-red-800">
              {gap.unit.label} · {gap.date}: short by {ctx.coverage(gap.unit, gap.date).short}
            </b>
            <button onClick={() => setGap(null)} className="ml-auto rounded-lg px-3 py-1 font-medium text-red-700 hover:bg-red-100">
              Close
            </button>
          </div>
          {ctx.backups(gap.unit, gap.date).map((c) => (
            <div key={c.employee._id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-3 py-2">
              <span className="font-semibold text-slate-900">{c.employee.name}</span>
              <span className="text-slate-600">{c.reason}</span>
              {c.warnings.length > 0 && <span className="text-amber-700">⚠ {c.warnings.join(", ")}</span>}
              <button
                disabled={saving}
                onClick={() => save(c.employee._id, gap.date, c.shift ?? gap.unit.rule?.allowedShifts?.[0] ?? "General", gap.unit)}
                className="ml-auto rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
              >
                Assign
              </button>
            </div>
          ))}
          {ctx.backups(gap.unit, gap.date).length === 0 && (
            <p className="text-red-800">Nobody is available: everyone else is on leave. Escalate to the operations manager.</p>
          )}
        </div>
      )}

      {/* Single employee month grid */}
      {employeeOnly && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div>{person(employeeOnly)}</div>
          <div className="grid grid-cols-7 gap-2">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="pb-1 text-center font-semibold text-slate-400">{d}</div>
            ))}
            {Array.from({ length: leading }, (_, i) => <div key={`blank-${i}`} />)}
            {dates.map((d) => (
              <div
                key={d}
                className={`rounded-xl border p-1.5 ${d === today ? "border-slate-900" : "border-slate-100"} ${isWeekend(d) ? "bg-slate-50" : "bg-white"}`}
              >
                <div className="mb-1 font-semibold text-slate-700">{Number(d.slice(8))}</div>
                {tile(employeeOnly, d, true)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Roster table */}
      <div className="max-h-[70vh] overflow-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-max border-separate border-spacing-0">
          <thead className="sticky top-0 z-20 bg-white">
            <tr>
              <th className={`${sticky} z-30 text-slate-900`}>
                {employeeOnly ? "Coverage" : `Employee (${people.length})`}
              </th>
              {dates.map((d) => (
                <th
                  key={d}
                  title={ctx.holidayOf(d)?.name}
                  className={`${headCell} min-w-10 ${
                    ctx.holidayOf(d) ? "bg-violet-100" : isWeekend(d) ? "bg-slate-50" : "bg-white"
                  } ${d === today ? "border-b-2 border-b-slate-900" : ""}`}
                >
                  <div className="text-[10px] font-medium text-slate-400">{DOW[weekday(d)]}</div>
                  <div className="text-sm font-semibold text-slate-800">{Number(d.slice(8))}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!employeeOnly && people.map((emp) => (
              <tr key={emp._id} className="hover:bg-slate-50/70">
                <td className={sticky}>{person(emp)}</td>
                {dates.map((d) => (
                  <td key={d} className={`${bodyCell} ${isWeekend(d) ? "bg-slate-50/60" : ""}`}>{tile(emp, d)}</td>
                ))}
              </tr>
            ))}
            {people.length === 0 && (
              <tr><td colSpan={dates.length + 1} className="p-8 text-center text-slate-500">No employees found for this view.</td></tr>
            )}

            {!employeeOnly && people.length > 1 && (
              <tr>
                <td className={`${sticky} bg-slate-50 font-semibold text-slate-700`}>On week off</td>
                {dates.map((d) => {
                  const n = woByDate[d];
                  const over = n > woLimit;
                  return (
                    <td key={d} className={`${bodyCell} bg-slate-50`}>
                      <span
                        title={`${n} on week off`}
                        className={`inline-block min-w-6 rounded-md px-1 py-0.5 font-semibold tabular-nums ${
                          over ? "bg-red-600 text-white" : n ? "bg-slate-200 text-slate-600" : "text-slate-300"
                        }`}
                      >
                        {n || "·"}
                      </span>
                    </td>
                  );
                })}
              </tr>
            )}

            {units.length > 0 && (
              <tr>
                <td colSpan={dates.length + 1} className="border-b border-slate-100 bg-slate-100 px-4 py-2 font-bold text-slate-800">
                  Coverage (working / required)
                </td>
              </tr>
            )}
            {units.map((unit) => (
              <tr key={unit.key}>
                <td className={sticky}>{unit.label}</td>
                {dates.map((d) => {
                  const { need, have, short } = ctx.coverage(unit, d);
                  return (
                    <td key={d} className={bodyCell}>
                      {need === 0 ? (
                        <span className="text-slate-300" title="Closed">·</span>
                      ) : (
                        <button
                          disabled={!short}
                          onClick={() => { setGap({ unit, date: d }); setCell(null); }}
                          className={`w-full rounded-md py-1 font-semibold tabular-nums ${
                            short ? "bg-red-600 text-white shadow-sm shadow-red-600/30" : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {have}/{need}
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Conflict list */}
      {gaps.length > 0 && (
        <div className="space-y-1 rounded-2xl border border-red-200 bg-red-50/70 p-4">
          <b className="text-sm text-red-700">Coverage conflicts ({gaps.length})</b>
          <div className="max-h-60 overflow-auto">
            {gaps.map((g) => (
              <button
                key={`${g.unit.key}|${g.date}`}
                onClick={() => { setGap({ unit: g.unit, date: g.date }); setCell(null); }}
                className="block w-full rounded-lg px-2 py-1.5 text-left text-red-700 transition hover:bg-red-100"
              >
                {g.date} · {g.unit.label}: {g.have} of {g.need} staff. Click to find a backup.
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}