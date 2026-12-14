export type Ref = string | { _id: string; name?: string } | null | undefined;

export interface Employee {
  _id: string;
  name: string;
  pod?: Ref;
  weeklyOffs?: number[];
  maxConsecutiveWorkDays?: number;
}
export interface RosterEntry {
  employee: Ref;
  date: string;
  shift: string;
  brand?: Ref;
  process?: Ref;
  pod?: Ref;
}
export interface Assignment {
  employee: Ref;
  brand: Ref;
  process: Ref;
  pod?: Ref;
  shift?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  active?: boolean;
}
export interface Leave {
  employee: Ref;
  type: string;
  status: string;
  startDate: string;
  endDate: string;
}
export interface WorkingRule {
  brand?: Ref;
  process?: Ref;
  minimumStaff: number;
  minimumStaffByDay?: Record<string, number>; // "0" = Sunday
  workingDays: number[];
  operatesOnHolidays?: boolean;
  allowedShifts?: string[];
  active?: boolean;
  updatedAt?: string;
}
export interface Holiday {
  date: string; // YYYY-MM-DD
  name: string;
}

export interface Unit {
  key: string;
  brandId: string;
  processId: string;
  label: string;
  rule?: WorkingRule;
}

export const idOf = (ref: Ref): string =>
  !ref ? "" : typeof ref === "string" ? ref : ref._id;
export const nameOf = (ref: Ref): string =>
  ref && typeof ref === "object" ? ref.name ?? ref._id : ref ?? "";

// Compare calendar days as strings, so the time of day never matters.
export const dayKey = (date: string) => date.slice(0, 10);
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

export function monthDates(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

const inRange = (date: string, from?: string, to?: string) =>
  (!from || dayKey(from) <= date) && (!to || dayKey(to) >= date);

export function buildContext(input: {
  entries: RosterEntry[];
  employees: Employee[];
  assignments: Assignment[];
  leaves: Leave[];
  rules: WorkingRule[];
  holidays: Holiday[];
}) {
  const { employees, assignments, leaves, rules, holidays } = input;
  const entryMap = new Map<string, RosterEntry>();
  input.entries.forEach((e) => entryMap.set(`${idOf(e.employee)}|${dayKey(e.date)}`, e));

  const entryOf = (empId: string, date: string) => entryMap.get(`${empId}|${date}`);
  const holidayOf = (date: string) => holidays.find((h) => dayKey(h.date) === date);
  const leaveOf = (empId: string, date: string, status = "Approved") =>
    leaves.find(
      (l) => idOf(l.employee) === empId && l.status === status && inRange(date, l.startDate, l.endDate)
    );
  const assignmentsOf = (empId: string, date: string) =>
    assignments.filter(
      (a) => a.active !== false && idOf(a.employee) === empId && inRange(date, a.effectiveFrom, a.effectiveTo)
    );

  // Most specific active rule wins: brand + process, then brand, then process, then global.
  const ruleFor = (brandId: string, processId: string) => {
    const score = (r: WorkingRule) => (r.brand ? 2 : 0) + (r.process ? 1 : 0);
    return rules
      .filter(
        (r) =>
          r.active !== false &&
          (!r.brand || idOf(r.brand) === brandId) &&
          (!r.process || idOf(r.process) === processId)
      )
      .sort(
        (a, b) =>
          score(b) - score(a) ||
          Date.parse(b.updatedAt ?? "1970-01-01") - Date.parse(a.updatedAt ?? "1970-01-01")
      )[0];
  };

  // Every brand + process that needs cover, from assignments and from rules.
  const unitMap = new Map<string, Unit>();
  const addUnit = (brand: Ref, process: Ref) => {
    const brandId = idOf(brand);
    const processId = idOf(process);
    const key = `${brandId}|${processId}`;
    if (!brandId || !processId || unitMap.has(key)) return;
    unitMap.set(key, {
      key,
      brandId,
      processId,
      label: `${nameOf(brand)} · ${nameOf(process)}`,
      rule: ruleFor(brandId, processId),
    });
  };
  assignments.filter((a) => a.active !== false).forEach((a) => addUnit(a.brand, a.process));
  rules.filter((r) => r.active !== false).forEach((r) => addUnit(r.brand, r.process));
  const units = [...unitMap.values()].sort((a, b) => a.label.localeCompare(b.label));

  // With no rule configured, assume 1 person every day so the gap is visible.
  const required = (unit: Unit, date: string) => {
    const rule = unit.rule;
    if (!rule) return 1;
    const day = weekday(date);
    if (!rule.workingDays.includes(day)) return 0;
    if (rule.operatesOnHolidays === false && holidayOf(date)) return 0;
    return rule.minimumStaffByDay?.[String(day)] ?? rule.minimumStaff;
  };

  const isWorking = (empId: string, date: string) => {
    const entry = entryOf(empId, date);
    return !!entry && entry.shift !== "OFF" && !leaveOf(empId, date);
  };

  // A working employee covers their own assignments, plus any brand/process set on that day's entry.
  const coveringStaff = (unit: Unit, date: string) =>
    employees.filter((emp) => {
      if (!isWorking(emp._id, date)) return false;
      const entry = entryOf(emp._id, date)!;
      const allowed = unit.rule?.allowedShifts;
      if (allowed?.length && !allowed.includes(entry.shift)) return false;
      const own = assignmentsOf(emp._id, date).some(
        (a) => idOf(a.brand) === unit.brandId && idOf(a.process) === unit.processId
      );
      return own || (idOf(entry.brand) === unit.brandId && idOf(entry.process) === unit.processId);
    });

  const coverage = (unit: Unit, date: string) => {
    const need = required(unit, date);
    const have = coveringStaff(unit, date).length;
    return { need, have, short: Math.max(0, need - have) };
  };

  const streakIfWorking = (empId: string, date: string) => {
    const at = (offset: number) => {
      const d = new Date(`${date}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + offset);
      return d.toISOString().slice(0, 10);
    };
    let streak = 1;
    for (const step of [-1, 1]) {
      for (let i = 1; i <= 31 && isWorking(empId, at(step * i)); i++) streak++;
    }
    return streak;
  };

  // Backups: anyone not on leave, from any pod. Closest match first; problems are listed, not hidden.
  const backups = (unit: Unit, date: string) => {
    const unitPods = new Set(
      assignments
        .filter((a) => idOf(a.brand) === unit.brandId && idOf(a.process) === unit.processId)
        .map((a) => idOf(a.pod))
        .filter(Boolean)
    );
    const covering = new Set(coveringStaff(unit, date).map((e) => e._id));

    return employees
      .filter((e) => !covering.has(e._id) && !leaveOf(e._id, date))
      .map((employee) => {
        const own = assignmentsOf(employee._id, date);
        const knowsBrand = own.some((a) => idOf(a.brand) === unit.brandId);
        const knowsProcess = own.some((a) => idOf(a.process) === unit.processId);
        const podRef = own.find((a) => a.pod)?.pod ?? employee.pod;
        const samePod = unitPods.has(idOf(podRef));
        const working = isWorking(employee._id, date);

        const warnings: string[] = [];
        if (working) warnings.push("already working, adds a second job");
        else if (employee.weeklyOffs?.includes(weekday(date))) warnings.push("on weekly off");
        const max = employee.maxConsecutiveWorkDays;
        if (!working && max && streakIfWorking(employee._id, date) > max) {
          warnings.push(`over ${max}-day streak`);
        }

        const reason =
          [knowsBrand && "knows brand", knowsProcess && "knows process"].filter(Boolean).join(", ") ||
          "new to this work";
        const team = samePod ? "same pod" : `other pod${podRef && typeof podRef === "object" ? `: ${nameOf(podRef)}` : ""}`;
        const score =
          (knowsBrand ? 4 : 0) + (knowsProcess ? 2 : 0) + (samePod ? 1 : 0) - warnings.length * 3;
        const shift = working ? entryOf(employee._id, date)!.shift : undefined;

        return { employee, reason: `${reason} · ${team}`, warnings, score, shift };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
  };

  return { units, entryOf, holidayOf, leaveOf, assignmentsOf, coverage, coveringStaff, backups, isWorking };
}