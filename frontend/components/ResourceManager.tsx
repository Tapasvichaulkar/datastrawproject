"use client";

import { useEffect, useState } from "react";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import MainLayout from "@/components/MainLayout";
import { resourceAPI, workingRuleAPI } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";

interface ResourceRecord {
  _id: string;
  name?: string;
  [key: string]: unknown;
}

interface ResourceManagerProps {
  title: string;
  endpoint: string;
  fields?: string[];
  useWorkingRuleAPI?: boolean;
}

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-teal-600 focus:ring-4 focus:ring-teal-600/15 sm:text-sm";

const labelOf = (field: string) => {
  const text = field.replace(/([A-Z])/g, " $1").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const toList = (response: any): ResourceRecord[] => {
  const result = response.data?.data ?? response.data;
  return Array.isArray(result) ? result : [];
};

function Value({ field, value }: { field: string; value: unknown }) {
  if (value === undefined || value === null || value === "") {
    return <span className="text-slate-400">Not added</span>;
  }
  if (field === "status" || field === "active") {
    const text =
      typeof value === "boolean" ? (value ? "Active" : "Inactive") : String(value);
    const tone =
      text === "Active"
        ? "bg-emerald-50 text-emerald-700"
        : text === "Draft"
          ? "bg-amber-50 text-amber-800"
          : "bg-slate-100 text-slate-600";
    return (
      <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>
        {text}
      </span>
    );
  }
  if (typeof value === "object") {
    return <>{(value as { name?: string }).name || "Not added"}</>;
  }
  return <>{String(value)}</>;
}

export default function ResourceManager({
  title,
  endpoint,
  fields = ["name", "description", "status"],
  useWorkingRuleAPI = false,
}: ResourceManagerProps) {
  const [records, setRecords] = useState<ResourceRecord[]>([]);
  const [options, setOptions] = useState<ResourceRecord[]>([]);
  const [form, setForm] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  // Processes pick a brand, pods pick a process
  const relation =
    endpoint === "processes" ? "brand" : endpoint === "pods" ? "process" : null;

  const loadRecords = async () => {
    try {
      setLoading(true);
      setError("");
      const response = useWorkingRuleAPI
        ? await workingRuleAPI.getAll()
        : await resourceAPI.getAll(endpoint);
      setRecords(toList(response));

      if (relation) {
        const source = relation === "brand" ? "brands" : "processes";
        setOptions(toList(await resourceAPI.getAll(source)));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, [endpoint, useWorkingRuleAPI]);

  const closeForm = () => {
    setForm({});
    setEditingId(null);
    setShowForm(false);
    setError("");
  };

  const openForm = (record?: ResourceRecord) => {
    const values: Record<string, string> = {};
    if (record) {
      fields.forEach((field) => {
        const value = record[field];
        if ((field === "brand" || field === "process") && value && typeof value === "object") {
          values[field] = (value as { _id?: string })._id ?? "";
        } else if (["string", "number", "boolean"].includes(typeof value)) {
          values[field] = String(value);
        } else {
          values[field] = "";
        }
      });
    }
    setForm(values);
    setEditingId(record?._id ?? null);
    setError("");
    setShowForm(true);
  };

  const saveRecord = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setSaving(true);
      setError("");
      const payload: Record<string, unknown> = { ...form };

      if (useWorkingRuleAPI) {
        if (editingId) await workingRuleAPI.update(editingId, payload);
        else await workingRuleAPI.create(payload);
      } else if (editingId) {
        await resourceAPI.update(endpoint, editingId, payload);
      } else {
        await resourceAPI.create(endpoint, payload);
      }

      closeForm();
      await loadRecords();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteRecord = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this record?")) return;
    try {
      setError("");
      if (useWorkingRuleAPI) await workingRuleAPI.delete(id);
      else await resourceAPI.delete(endpoint, id);
      await loadRecords();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const search = query.trim().toLowerCase();
  const visible = records.filter((record) =>
    fields.some((field) => {
      const value = record[field];
      const text =
        value && typeof value === "object"
          ? (value as { name?: string }).name
          : value;
      return String(text ?? "").toLowerCase().includes(search);
    })
  );

  const [mainField, ...otherFields] = fields;

  const actions = (record: ResourceRecord) => (
    <div className="flex shrink-0 justify-end gap-1">
      <button
        onClick={() => openForm(record)}
        aria-label={`Edit ${record.name ?? "record"}`}
        className="rounded-lg p-2.5 text-slate-500 hover:bg-teal-50 hover:text-teal-700 focus-visible:ring-2 focus-visible:ring-teal-600"
      >
        <Pencil size={17} />
      </button>
      <button
        onClick={() => deleteRecord(record._id)}
        aria-label={`Delete ${record.name ?? "record"}`}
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

  const renderInput = (field: string) => {
    const props = {
      value: form[field] ?? "",
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { value } = e.target;
        setForm((previous) => ({ ...previous, [field]: value }));
      },
      className: inputClass,
    };

    if (field === relation) {
      return (
        <select {...props} required>
          <option value="">Select {field}</option>
          {options.map((option) => (
            <option key={option._id} value={option._id}>
              {option.name || "Unnamed"}
            </option>
          ))}
        </select>
      );
    }
    if (field === "status") {
      return (
        <select {...props} value={form[field] || "Active"}>
          <option>Active</option>
          <option>Inactive</option>
          <option>Draft</option>
        </select>
      );
    }
    if (field === "active") {
      return (
        <select {...props} value={form[field] || "true"}>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
      );
    }
    return (
      <input
        {...props}
        required={field === "name"}
        placeholder={`Enter ${labelOf(field).toLowerCase()}`}
      />
    );
  };

  return (
    <MainLayout title={title}>
      <div className="space-y-5">
        <header className="flex flex-col gap-5 rounded-2xl bg-teal-900 p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
            <p className="mt-1.5 text-sm text-teal-100">
              {loading ? "Loading…" : `${records.length} in total`}
            </p>
          </div>
          <button
            onClick={() => openForm()}
            className="flex items-center justify-center gap-2 rounded-lg bg-amber-300 px-5 py-3 text-sm font-semibold text-teal-950 hover:bg-amber-200 focus-visible:ring-4 focus-visible:ring-white/50"
          >
            <Plus size={18} /> Add new
          </button>
        </header>

        {!showForm && errorBox}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-4">
            <label className="relative block md:max-w-sm">
              <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${title.toLowerCase()}`}
                aria-label={`Search ${title}`}
                className={`${inputClass} pl-10`}
              />
            </label>
          </div>

          {loading ? (
            <div className="space-y-3 p-4" aria-label="Loading">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-semibold text-slate-800">
                {records.length ? "No matches found" : "Nothing here yet"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {records.length ? "Try a different search." : "Use “Add new” to create the first one."}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile */}
              <ul className="divide-y divide-slate-100 md:hidden">
                {visible.map((record) => (
                  <li key={record._id} className="p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="min-w-0 break-words font-semibold text-slate-900">
                        <Value field={mainField} value={record[mainField]} />
                      </p>
                      {actions(record)}
                    </div>
                    <dl className="mt-2 space-y-2 text-sm">
                      {otherFields.map((field) => (
                        <div key={field} className="flex items-start justify-between gap-4">
                          <dt className="shrink-0 text-slate-500">{labelOf(field)}</dt>
                          <dd className="min-w-0 break-words text-right text-slate-700">
                            <Value field={field} value={record[field]} />
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                ))}
              </ul>

              {/* Tablet and desktop */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      {fields.map((field) => (
                        <th key={field} className="px-4 py-3 font-medium">{labelOf(field)}</th>
                      ))}
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visible.map((record) => (
                      <tr key={record._id} className="hover:bg-teal-50/40">
                        {fields.map((field) => (
                          <td
                            key={field}
                            className={`px-4 py-3 ${field === mainField ? "font-semibold text-slate-900" : "text-slate-600"}`}
                          >
                            <Value field={field} value={record[field]} />
                          </td>
                        ))}
                        <td className="px-4 py-3">{actions(record)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-slate-900/50 sm:items-stretch sm:justify-end"
          onKeyDown={(e) => e.key === "Escape" && !saving && closeForm()}
        >
          <form
            onSubmit={saveRecord}
            role="dialog"
            aria-modal="true"
            aria-labelledby="form-title"
            className="flex max-h-[90vh] w-full flex-col rounded-t-2xl bg-white sm:max-h-full sm:max-w-md sm:rounded-none"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 id="form-title" className="text-lg font-bold text-slate-900">
                {editingId ? "Edit record" : "Add new record"}
              </h3>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {errorBox}
              {fields.map((field) => (
                <label key={field} className="block space-y-1.5">
                  <span className="text-sm font-medium text-slate-700">{labelOf(field)}</span>
                  {renderInput(field)}
                </label>
              ))}
            </div>

            <div className="flex gap-3 border-t border-slate-200 p-5">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="flex-1 rounded-lg border border-slate-300 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                disabled={saving}
                className="flex-1 rounded-lg bg-teal-700 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}
    </MainLayout>
  );
}