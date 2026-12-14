"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import MainLayout from "@/components/MainLayout";
import ConflictPanel from "@/components/ConflictPanel";

import { rosterAPI } from "@/lib/api";
import { getCurrentMonth, getErrorMessage } from "@/lib/utils";

import { Conflict, Roster } from "@/types";

/* ---------- helpers ---------- */

function shiftMonth(value: string, delta: number) {
  const [year, mon] = value.split("-").map(Number);
  const date = new Date(year, mon - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonth(value: string) {
  if (!value) return "";
  const [year, mon] = value.split("-").map(Number);
  return new Date(year, mon - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

/* ---------- small UI pieces ---------- */

function ChevronLeft() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5" aria-hidden="true">
      <path
        d="M12 5l-5 5 5 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5" aria-hidden="true">
      <path
        d="M8 5l5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function StatBlock({
  label,
  value,
  dotClass,
  valueClass = "text-slate-900",
  loading,
}: {
  label: string;
  value: number;
  dotClass?: string;
  valueClass?: string;
  loading: boolean;
}) {
  return (
    <div className="px-5 py-4 sm:px-6 sm:py-5">
      <div className="flex items-center gap-2 text-sm text-slate-500">
        {dotClass && (
          <span className={`h-2 w-2 rounded-full ${dotClass}`} aria-hidden="true" />
        )}
        {label}
      </div>
      {loading ? (
        <div className="mt-2 h-9 w-12 animate-pulse rounded-md bg-slate-100" />
      ) : (
        <p
          className={`mt-1 text-3xl font-semibold tabular-nums tracking-tight sm:text-4xl ${valueClass}`}
        >
          {value}
        </p>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div
      className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"
      aria-busy="true"
      aria-label="Loading conflicts"
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex animate-pulse items-start gap-4 rounded-xl border border-slate-100 p-4"
        >
          <div className="h-10 w-10 shrink-0 rounded-full bg-slate-100" />
          <div className="flex-1 space-y-2.5">
            <div className="h-4 w-2/5 rounded bg-slate-100" />
            <div className="h-3 w-4/5 rounded bg-slate-100" />
            <div className="h-3 w-3/5 rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ monthLabel }: { monthLabel: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center sm:py-20">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <svg viewBox="0 0 24 24" fill="none" className="h-7 w-7" aria-hidden="true">
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <h3 className="mt-5 text-lg font-semibold text-slate-900">
        No conflicts in {monthLabel}
      </h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500">
        Every shift is covered and nobody is double-booked. Pick another month
        to check its roster.
      </p>
    </div>
  );
}

/* ---------- page ---------- */

export default function Conflicts() {
  const [month, setMonth] = useState("");
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Initialize current month after component mounts
  useEffect(() => {
    setMonth(getCurrentMonth());
  }, []);

  // Load conflicts whenever month changes (or the user retries)
  const loadConflicts = useCallback(async (targetMonth: string) => {
    try {
      setLoading(true);
      setError("");

      const response = await rosterAPI.getAll();
      const result = response.data?.data ?? response.data;

      const rosters: Roster[] = Array.isArray(result)
        ? result
        : result
          ? [result]
          : [];

      const found = rosters.filter((roster) => roster.month === targetMonth);

      setConflicts(found.flatMap((roster) => roster.conflicts ?? []));
    } catch (err) {
      setError(getErrorMessage(err));
      setConflicts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!month) return;
    loadConflicts(month);
  }, [month, reloadKey, loadConflicts]);

  // Conflict statistics
  const { criticalCount, warningCount, otherCount } = useMemo(() => {
    const critical = conflicts.filter((c) => c.severity === "critical").length;
    const warning = conflicts.filter((c) => c.severity === "warning").length;
    return {
      criticalCount: critical,
      warningCount: warning,
      otherCount: conflicts.length - critical - warning,
    };
  }, [conflicts]);

  const total = conflicts.length;
  const monthLabel = formatMonth(month);
  const pct = (n: number) => (total ? (n / total) * 100 : 0);

  const showEmpty = !loading && !error && total === 0;
  const showList = !loading && total > 0;

  return (
    <MainLayout title="Conflicts">
      <div className="mx-auto w-full max-w-5xl space-y-6 sm:space-y-8">
        {/* Page header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Roster conflicts
            </h2>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-500 sm:text-base">
              Scheduling issues and coverage gaps found in the roster for the
              selected month.
            </p>
          </div>

          {/* Month stepper */}
          <div
            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:w-auto sm:justify-start"
            role="group"
            aria-label="Select month"
          >
            <button
              type="button"
              onClick={() => month && setMonth(shiftMonth(month, -1))}
              disabled={!month}
              aria-label="Previous month"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 disabled:opacity-40"
            >
              <ChevronLeft />
            </button>

            <label className="relative flex h-10 min-w-[10.5rem] cursor-pointer items-center justify-center rounded-lg px-3 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 focus-within:outline focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-indigo-500">
              <span aria-hidden="true">{monthLabel || "Loading…"}</span>
              <span className="sr-only">Month</span>
              <input
                type="month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>

            <button
              type="button"
              onClick={() => month && setMonth(shiftMonth(month, 1))}
              disabled={!month}
              aria-label="Next month"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 disabled:opacity-40"
            >
              <ChevronRight />
            </button>
          </div>
        </header>

        {/* Error message */}
        {error && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
          >
            <div className="flex items-start gap-3">
              <svg
                viewBox="0 0 20 20"
                fill="currentColor"
                className="mt-0.5 h-5 w-5 shrink-0 text-red-500"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM9 6a1 1 0 112 0v4a1 1 0 11-2 0V6zm1 8a1 1 0 100-2 1 1 0 000 2z"
                  clipRule="evenodd"
                />
              </svg>
              <div>
                <p className="text-sm font-semibold text-red-800">
                  Couldn’t load conflicts
                </p>
                <p className="mt-0.5 text-sm text-red-700">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="shrink-0 rounded-lg bg-white px-4 py-2 text-sm font-medium text-red-700 ring-1 ring-red-200 transition-colors hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
            >
              Try again
            </button>
          </div>
        )}

        {/* Summary */}
        <section
          aria-label="Conflict summary"
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 sm:grid-cols-3 sm:divide-y-0">
            <div className="col-span-2 sm:col-span-1">
              <StatBlock label="Total issues" value={total} loading={loading} />
            </div>
            <StatBlock
              label="Critical"
              value={criticalCount}
              dotClass="bg-red-500"
              valueClass={criticalCount ? "text-red-600" : "text-slate-900"}
              loading={loading}
            />
            <StatBlock
              label="Warnings"
              value={warningCount}
              dotClass="bg-amber-500"
              valueClass={warningCount ? "text-amber-600" : "text-slate-900"}
              loading={loading}
            />
          </div>

          {/* Severity mix bar */}
          <div
            className="flex h-1.5 w-full bg-slate-100"
            role="img"
            aria-label={`${criticalCount} critical, ${warningCount} warnings, ${otherCount} other`}
          >
            {!loading && total > 0 && (
              <>
                <div
                  className="bg-red-500 transition-all duration-500"
                  style={{ width: `${pct(criticalCount)}%` }}
                />
                <div
                  className="bg-amber-400 transition-all duration-500"
                  style={{ width: `${pct(warningCount)}%` }}
                />
                <div
                  className="bg-slate-300 transition-all duration-500"
                  style={{ width: `${pct(otherCount)}%` }}
                />
              </>
            )}
          </div>
        </section>

        {/* Conflict list */}
        <section aria-live="polite">
          {loading && <ListSkeleton />}

          {showEmpty && <EmptyState monthLabel={monthLabel} />}

          {showList && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <ConflictPanel
                conflicts={conflicts}
                title={`Detected roster issues in ${monthLabel}`}
              />
            </div>
          )}
        </section>
      </div>
    </MainLayout>
  );
}