
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  Building2,
  CalendarDays,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import MainLayout from "./MainLayout";
import StatCard from "@/components/StatCard";
import ConflictPanel from "@/components/ConflictPanel";
import { employeeAPI, resourceAPI, rosterAPI } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";
import { Conflict } from "@/types";

const BAR_COLORS = ["#2563eb", "#7c3aed", "#059669"];

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lg">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-lg font-bold text-slate-900">
        {payload[0].value}
      </p>
    </div>
  );
}

export default function Dashboard() {
  const [employees, setEmployees] = useState(0);
  const [brands, setBrands] = useState(0);
  const [rosterCount, setRosterCount] = useState(0);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // Date and greeting state
  const [month, setMonth] = useState("");
  const [greetingText, setGreetingText] = useState("Hello");

  // Calculate current month and greeting after mounting
  useEffect(() => {
    const now = new Date();

    const monthText = now.toLocaleString("en-IN", {
      month: "long",
      year: "numeric",
    });

    const hour = now.getHours();

    let greeting = "Good evening";

    if (hour < 12) {
      greeting = "Good morning";
    } else if (hour < 17) {
      greeting = "Good afternoon";
    }

    setMonth(monthText);
    setGreetingText(greeting);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [employeeRes, brandRes, rosterRes] = await Promise.all([
        employeeAPI.getAll(),
        resourceAPI.getAll("brands"),
        rosterAPI.getAll(),
      ]);

      const employeeData =
        employeeRes.data?.data ?? employeeRes.data;

      const brandData =
        brandRes.data?.data ?? brandRes.data;

      const rosterData =
        rosterRes.data?.data ?? rosterRes.data;

      setEmployees(
        Array.isArray(employeeData) ? employeeData.length : 0
      );

      setBrands(
        Array.isArray(brandData) ? brandData.length : 0
      );

      const rosters = Array.isArray(rosterData)
        ? rosterData
        : rosterData
          ? [rosterData]
          : [];

      setRosterCount(rosters.length);

      setConflicts(
        rosters.flatMap(
          (roster: { conflicts?: Conflict[] }) =>
            roster.conflicts ?? []
        )
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const chartData = useMemo(
    () => [
      { name: "Employees", total: employees },
      { name: "Brands", total: brands },
      { name: "Rosters", total: rosterCount },
    ],
    [employees, brands, rosterCount]
  );

  const allClear =
    !loading && !error && conflicts.length === 0;

  return (
    <MainLayout title="Dashboard">
      <div className="space-y-6">
        {/* Header */}
        <section className="relative overflow-hidden rounded-3xl bg-slate-900 p-6 text-white sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-blue-500/30 blur-3xl" />

          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-violet-500/20 blur-3xl" />

          <div className="relative flex flex-wrap items-end justify-between gap-4">
            <div>
              {month && (
                <span className="inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-200">
                  {month}
                </span>
              )}

              <h2 className="mt-3 text-3xl font-bold tracking-tight">
                {greetingText}, welcome back
              </h2>

              <p className="mt-1.5 max-w-xl text-sm text-slate-300">
                {loading
                  ? "Loading your workforce numbers…"
                  : allClear
                    ? `${employees} employees across ${brands} brands, and no roster conflicts to fix.`
                    : `${employees} employees across ${brands} brands. ${conflicts.length} roster ${
                        conflicts.length === 1
                          ? "conflict needs"
                          : "conflicts need"
                      } your attention.`}
              </p>
            </div>

            <button
              onClick={loadDashboard}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-sm transition hover:bg-slate-100 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${
                  loading ? "animate-spin" : ""
                }`}
              />
              Refresh
            </button>
          </div>
        </section>

        {/* Error */}
        {error && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />

            <span className="flex-1">{error}</span>

            <button
              onClick={loadDashboard}
              className="rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700"
            >
              Try again
            </button>
          </div>
        )}

        {/* Stats */}
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Employees"
            value={loading ? "..." : employees}
            icon={Users}
            color="blue"
          />

          <StatCard
            title="Total Brands"
            value={loading ? "..." : brands}
            icon={Building2}
            color="purple"
          />

          <StatCard
            title="Monthly Rosters"
            value={loading ? "..." : rosterCount}
            icon={CalendarDays}
            color="green"
          />

          <StatCard
            title="Reported Conflicts"
            value={loading ? "..." : conflicts.length}
            icon={AlertTriangle}
            color="red"
          />
        </div>

        {/* Chart + Conflicts */}
        <div className="grid gap-6 xl:grid-cols-5">
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-3">
            <div className="mb-5 flex items-baseline justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Workforce overview
                </h3>

                <p className="text-sm text-slate-500">
                  Employees, brands and rosters in your system
                </p>
              </div>
            </div>

            <div className="h-72">
              {loading ? (
                <div className="flex h-full items-end gap-6 px-6">
                  {[60, 35, 20].map((h, i) => (
                    <div
                      key={i}
                      style={{ height: `${h}%` }}
                      className="flex-1 animate-pulse rounded-t-xl bg-slate-100"
                    />
                  ))}
                </div>
              ) : (
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >
                  <BarChart
                    data={chartData}
                    barCategoryGap="30%"
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#e2e8f0"
                      vertical={false}
                    />

                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{
                        fill: "#64748b",
                        fontSize: 12,
                      }}
                    />

                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{
                        fill: "#94a3b8",
                        fontSize: 12,
                      }}
                    />

                    <Tooltip
                      content={<ChartTooltip />}
                      cursor={{ fill: "#f1f5f9" }}
                    />

                    <Bar
                      dataKey="total"
                      radius={[10, 10, 0, 0]}
                    >
                      {chartData.map((_, i) => (
                        <Cell
                          key={i}
                          fill={
                            BAR_COLORS[
                              i % BAR_COLORS.length
                            ]
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>

          {/* Conflict Panel */}
          <div className="xl:col-span-2">
            {allClear ? (
              <section className="flex h-full min-h-72 flex-col items-center justify-center rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                <CheckCircle2 className="h-10 w-10 text-emerald-600" />

                <h3 className="mt-3 font-semibold text-emerald-900">
                  No conflicts reported
                </h3>

                <p className="mt-1 max-w-xs text-sm text-emerald-700">
                  Every roster is clear. New conflicts will
                  show up here after you generate a roster.
                </p>
              </section>
            ) : (
              <ConflictPanel conflicts={conflicts} />
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
