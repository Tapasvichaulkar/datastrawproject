"use client";

import { useEffect, useState } from "react";
import {
  CalendarDays,
  RefreshCw,
  CheckCircle,
} from "lucide-react";

import MainLayout from "@/components/MainLayout";
import RosterCalendar from "@/components/RosterCalendar";
import { copyForGoogleSheets, exportCSV, exportExcel } from "@/components/exportroster";

import {
  assignmentAPI,
  employeeAPI,
  holidayAPI,
  leaveAPI,
  rosterAPI,
  workingRuleAPI,
} from "@/lib/api";
import type {
  Assignment,
  Holiday,
  Leave,
  RosterEntry,
  WorkingRule,
  Employee as CalendarEmployee,
} from "@/components/rostercoverage";
import { getCurrentMonth, getErrorMessage } from "@/lib/utils";

import {
  Employee,
  Roster as RosterType,
} from "@/types";

export default function Roster() {
  const [month, setMonth] = useState("");
  const [roster, setRoster] = useState<RosterType | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [rules, setRules] = useState<WorkingRule[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [compOffs, setCompOffs] = useState<
    Record<string, { earned: number; used: number; balance: number }>
  >({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Set current month after component mounts
  useEffect(() => {
    setMonth(getCurrentMonth());
  }, []);

  // Load roster and employees
  const loadRoster = async () => {
    if (!month) return;

    try {
      setLoading(true);

      const [
        rosterResponse,
        employeeResponse,
        assignmentResponse,
        leaveResponse,
        ruleResponse,
        holidayResponse,
        compOffResponse,
      ] = await Promise.all([
        rosterAPI.getAll(),
        employeeAPI.getAll(),
        assignmentAPI.getAll(),
        leaveAPI.getAll(),
        workingRuleAPI.getAll(),
        holidayAPI.getAll().catch(() => ({ data: { data: [] } })),
        holidayAPI.compOffs().catch(() => ({ data: { data: {} } })),
      ]);

      setAssignments(assignmentResponse.data?.data ?? []);
      setLeaves(leaveResponse.data?.data ?? []);
      setRules(ruleResponse.data?.data ?? []);
      setHolidays(holidayResponse.data?.data ?? []);
      setCompOffs(compOffResponse.data?.data ?? {});

      const rosterData =
        rosterResponse.data?.data ?? rosterResponse.data;

      const employeeData =
        employeeResponse.data?.data ?? employeeResponse.data;

      const rosters = Array.isArray(rosterData)
        ? rosterData
        : rosterData
          ? [rosterData]
          : [];

      const found =
        rosters.find(
          (item: RosterType) => item.month === month
        ) ?? null;

      setRoster(found);

      setEmployees(
        Array.isArray(employeeData)
          ? employeeData
          : []
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Reload whenever selected month changes
  useEffect(() => {
    if (!month) return;

    setError("");
    setMessage("");
    loadRoster();
  }, [month]);

  // Generate roster
  const generateRoster = async () => {
    if (!month) return;

    if (
      roster &&
      !window.confirm(
        "Regenerate this month? Manual changes are kept."
      )
    ) {
      return;
    }

    try {
      setLoading(true);
      setError("");
      setMessage("");

      const response = await rosterAPI.generate(month);

      const result =
        response.data?.data ?? response.data;

      if (result && result._id) {
        setRoster(result);
      }

      setMessage("Roster generation request completed.");

      await loadRoster();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Validate roster
  const validateRoster = async () => {
    if (!roster?._id) return;

    try {
      setLoading(true);
      setError("");
      setMessage("");

      await rosterAPI.validate(roster._id);

      setMessage("Roster validation completed. See the Conflicts page.");

      await loadRoster();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Publish roster
  const publishRoster = async () => {
    if (!roster?._id) return;

    if (!window.confirm("Publish this roster?")) return;

    try {
      setLoading(true);
      setError("");
      setMessage("");

      await rosterAPI.publish(roster._id);

      setMessage("Publish request completed.");

      await loadRoster();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Save one manual change, then reload so conflicts stay current
  const saveEntry = async (change: {
    employee: string;
    date: string;
    shift: string;
    brand?: string;
    process?: string;
    pod?: string;
  }) => {
    if (!roster?._id) return;

    setError("");
    setMessage("");
    await rosterAPI.updateEntry(roster._id, change);
    await loadRoster();
    setMessage("Change saved and roster revalidated.");
  };

  // Export the month on screen
  const exportData = () => ({
    month,
    entries: (roster?.entries ?? []) as unknown as RosterEntry[],
    employees: employees as unknown as CalendarEmployee[],
    leaves,
    holidays,
  });

  const runExport = async (action: () => void | Promise<void>, done: string) => {
    try {
      setError("");
      setMessage("");
      await action();
      setMessage(done);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const exportButton =
    "rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 disabled:opacity-50";

  return (
    <MainLayout title="Roster">
      <div className="space-y-6">

        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">
              Monthly Roster
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Generate, review and validate employee schedules.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">

            {/* Month Selector */}
            <label className="flex items-center gap-2 rounded-xl border bg-white px-3 py-2">
              <CalendarDays
                size={18}
                className="text-slate-500"
              />

              <input
                type="month"
                value={month}
                onChange={(event) =>
                  setMonth(event.target.value)
                }
                className="text-sm"
              />
            </label>

            {/* Generate Button */}
            <button
              onClick={generateRoster}
              disabled={loading || !month}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              <RefreshCw size={17} />
              Generate
            </button>

          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Success Message */}
        {message && (
          <div className="rounded-xl bg-green-50 p-4 text-sm text-green-700">
            {message}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-3">

          <button
            onClick={validateRoster}
            disabled={!roster || loading}
            className="rounded-xl border border-blue-200 bg-white px-4 py-3 text-sm font-semibold text-blue-700 disabled:opacity-50"
          >
            Validate Roster
          </button>

          <button
            onClick={publishRoster}
            disabled={!roster || loading}
            className="flex items-center gap-2 rounded-xl bg-green-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            <CheckCircle size={17} />
            Publish Roster
          </button>

          <button
            onClick={() => runExport(() => exportCSV(exportData()), "CSV downloaded.")}
            disabled={!roster || loading}
            className={exportButton}
          >
            Export CSV
          </button>

          <button
            onClick={() => runExport(() => exportExcel(exportData()), "Excel file downloaded.")}
            disabled={!roster || loading}
            className={exportButton}
          >
            Export Excel
          </button>

          <button
            onClick={() =>
              runExport(
                () => copyForGoogleSheets(exportData()),
                "Roster copied. In the new Google Sheet, click cell A1 and press Ctrl+V."
              )
            }
            disabled={!roster || loading}
            className={exportButton}
          >
            Google Sheets
          </button>

        </div>

        {/* Loading */}
        {loading && (
          <p className="text-sm text-slate-500">
            Loading roster...
          </p>
        )}

        {/* Roster Content */}
        {roster ? (
          <section className="rounded-2xl border bg-white p-5">

              <div className="mb-4 flex flex-wrap justify-between gap-2">

                <h3 className="font-semibold">
                  Roster Calendar
                </h3>

                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                  {roster.status ?? "Draft"}
                </span>

              </div>

              <RosterCalendar
                month={month}
                entries={(roster.entries ?? []) as unknown as RosterEntry[]}
                employees={employees as unknown as CalendarEmployee[]}
                assignments={assignments}
                leaves={leaves}
                rules={rules}
                holidays={holidays}
                compOffs={compOffs}
                onSave={saveEntry}
              />

          </section>
        ) : (
          !loading && month && (
            <div className="rounded-2xl border border-dashed bg-white p-12 text-center">

              <CalendarDays
                size={38}
                className="mx-auto text-slate-400"
              />

              <h3 className="mt-4 font-semibold">
                No roster for this month
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Click Generate to create a monthly roster.
              </p>

            </div>
          )
        )}

      </div>
    </MainLayout>
  );
}