"use client";

import { useEffect, useState } from "react";
import { Mail, Pencil, Phone, Plus, Search, Trash2, X } from "lucide-react";
import MainLayout from "@/components/MainLayout";
import { employeeAPI } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";
import { Employee } from "@/types";

const emptyForm = {
  employeeId: "",
  name: "",
  email: "",
  phone: "",
  status: "Active",
};

const fields = [
  { key: "employeeId", label: "Employee ID", type: "text" },
  { key: "name", label: "Full name", type: "text" },
  { key: "email", label: "Email", type: "email" },
  { key: "phone", label: "Phone (optional)", type: "tel" },
] as const;

const filters = ["All", "Active", "Inactive"] as const;

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-teal-600 focus:ring-4 focus:ring-teal-600/15 sm:text-sm";

const initials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");

function Avatar({ name }: { name: string }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-sm font-bold text-teal-800">
      {initials(name)}
    </span>
  );
}

function StatusBadge({ status = "Active" }: { status?: string }) {
  const active = status === "Active";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-emerald-500" : "bg-slate-400"}`} />
      {status}
    </span>
  );
}

export default function Employees() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");

  const loadEmployees = async () => {
    try {
      setLoading(true);
      const response = await employeeAPI.getAll();
      const result = response.data?.data ?? response.data;
      setEmployees(Array.isArray(result) ? result : []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  const openForm = (employee?: Employee) => {
    setForm(
      employee
        ? {
            employeeId: employee.employeeId ?? "",
            name: employee.name,
            email: employee.email,
            phone: employee.phone ?? "",
            status: employee.status ?? "Active",
          }
        : emptyForm
    );
    setEditingId(employee?._id ?? null);
    setError("");
    setShowForm(true);
  };

  const saveEmployee = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setSaving(true);
      setError("");
      if (editingId) {
        await employeeAPI.update(editingId, form);
      } else {
        await employeeAPI.create(form);
      }
      setShowForm(false);
      await loadEmployees();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteEmployee = async (id: string) => {
    if (!window.confirm("Delete this employee?")) return;
    try {
      setError("");
      await employeeAPI.delete(id);
      await loadEmployees();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const count = (f: (typeof filters)[number]) =>
    f === "All" ? employees.length : employees.filter((e) => (e.status ?? "Active") === f).length;

  const search = query.trim().toLowerCase();
  const visible = employees.filter(
    (e) =>
      (filter === "All" || (e.status ?? "Active") === filter) &&
      [e.name, e.email, e.employeeId, e.phone].some((v) => v?.toLowerCase().includes(search))
  );

  const actions = (employee: Employee) => (
    <div className="flex shrink-0 justify-end gap-1">
      <button
        onClick={() => openForm(employee)}
        aria-label={`Edit ${employee.name}`}
        className="rounded-lg p-2.5 text-slate-500 hover:bg-teal-50 hover:text-teal-700 focus-visible:ring-2 focus-visible:ring-teal-600"
      >
        <Pencil size={17} />
      </button>
      <button
        onClick={() => deleteEmployee(employee._id)}
        aria-label={`Delete ${employee.name}`}
        className="rounded-lg p-2.5 text-slate-500 hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-red-500"
      >
        <Trash2 size={17} />
      </button>
    </div>
  );

  const errorBox = error && (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      {error}
    </div>
  );

  return (
    <MainLayout title="Employees">
      <div className="space-y-5">
        <header className="flex flex-col gap-5 rounded-2xl bg-teal-900 p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Your team</h2>
            <p className="mt-1.5 text-sm text-teal-100">
              {loading
                ? "Loading employees…"
                : `${count("Active")} active, ${count("Inactive")} inactive`}
            </p>
          </div>
          <button
            onClick={() => openForm()}
            className="flex items-center justify-center gap-2 rounded-lg bg-amber-300 px-5 py-3 text-sm font-semibold text-teal-950 transition hover:bg-amber-200 focus-visible:ring-4 focus-visible:ring-white/50"
          >
            <Plus size={18} /> Add employee
          </button>
        </header>

        {!showForm && errorBox}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 md:flex-row md:items-center md:justify-between">
            <div className="flex rounded-lg bg-slate-100 p-1">
              {filters.map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  aria-pressed={filter === f}
                  className={`flex-1 rounded-md px-3.5 py-2 text-sm font-medium transition ${
                    filter === f ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {f} <span className="text-slate-400">{count(f)}</span>
                </button>
              ))}
            </div>
            <label className="relative md:w-80">
              <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, email, ID or phone"
                aria-label="Search employees"
                className={`${inputClass} pl-10`}
              />
            </label>
          </div>

          {loading ? (
            <div className="space-y-3 p-4" aria-label="Loading">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-semibold text-slate-800">
                {employees.length ? "No matching employees" : "No employees yet"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {employees.length
                  ? "Try a different search or filter."
                  : "Use “Add employee” to create your first record."}
              </p>
            </div>
          ) : (
            <>
              {/* Phones and small tablets */}
              <ul className="divide-y divide-slate-100 lg:hidden">
                {visible.map((e) => (
                  <li key={e._id} className="p-4">
                    <div className="flex items-center gap-3">
                      <Avatar name={e.name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-slate-900">{e.name}</p>
                        <p className="text-xs text-slate-500">{e.employeeId}</p>
                      </div>
                      <StatusBadge status={e.status} />
                    </div>
                    <div className="mt-3 flex items-end justify-between gap-2">
                      <div className="min-w-0 space-y-1.5 text-sm text-slate-600">
                        <a href={`mailto:${e.email}`} className="flex items-center gap-2">
                          <Mail size={15} className="shrink-0" />
                          <span className="truncate">{e.email}</span>
                        </a>
                        {e.phone && (
                          <a href={`tel:${e.phone}`} className="flex items-center gap-2">
                            <Phone size={15} className="shrink-0" /> {e.phone}
                          </a>
                        )}
                      </div>
                      {actions(e)}
                    </div>
                  </li>
                ))}
              </ul>

              {/* Desktop */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      {["Employee", "Employee ID", "Email", "Phone", "Status"].map((h) => (
                        <th key={h} className="px-4 py-3 font-medium">{h}</th>
                      ))}
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visible.map((e) => (
                      <tr key={e._id} className="hover:bg-teal-50/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3 font-semibold text-slate-900">
                            <Avatar name={e.name} /> {e.name}
                          </div>
                        </td>
                        <td className="px-4 py-3 tabular-nums text-slate-600">{e.employeeId}</td>
                        <td className="px-4 py-3 text-slate-600">{e.email}</td>
                        <td className="px-4 py-3 text-slate-600">{e.phone || "Not added"}</td>
                        <td className="px-4 py-3"><StatusBadge status={e.status} /></td>
                        <td className="px-4 py-3">{actions(e)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Bottom sheet on mobile, side panel on larger screens */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-slate-900/50 sm:items-stretch sm:justify-end"
          onKeyDown={(e) => e.key === "Escape" && !saving && setShowForm(false)}
        >
          <form
            onSubmit={saveEmployee}
            role="dialog"
            aria-modal="true"
            aria-labelledby="form-title"
            className="flex max-h-[90vh] w-full flex-col rounded-t-2xl bg-white sm:max-h-full sm:max-w-md sm:rounded-none"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 id="form-title" className="text-lg font-bold text-slate-900">
                {editingId ? "Edit employee" : "Add employee"}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                disabled={saving}
                aria-label="Close"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {errorBox}
              {fields.map(({ key, label, type }) => (
                <label key={key} className="block space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">{label}</span>
                  <input
                    autoFocus={key === "employeeId"}
                    required={key !== "phone"}
                    type={type}
                    value={form[key]}
                    onChange={(e) => setForm((old) => ({ ...old, [key]: e.target.value }))}
                    className={inputClass}
                  />
                </label>
              ))}
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Status</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm((old) => ({ ...old, status: e.target.value }))}
                  className={inputClass}
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </label>
            </div>

            <div className="flex gap-3 border-t border-slate-200 p-5">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                disabled={saving}
                className="flex-1 rounded-lg border border-slate-300 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                disabled={saving}
                className="flex-1 rounded-lg bg-teal-700 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save employee"}
              </button>
            </div>
          </form>
        </div>
      )}
    </MainLayout>
  );
}