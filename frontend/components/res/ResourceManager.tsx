
"use client";

import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import MainLayout from "@/components/MainLayout";
import DataTable, { Column } from "@/components/DataTable";
import { resourceAPI, workingRuleAPI } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";

interface ResourceRecord {
  _id: string;
  name?: string;
  description?: string;
  status?: string;
  [key: string]: unknown;
}

interface ResourceManagerProps {
  title: string;
  endpoint: string;
  fields?: string[];
  useWorkingRuleAPI?: boolean;
}

export default function ResourceManager({
  title,
  endpoint,
  fields = ["name", "description", "status"],
  useWorkingRuleAPI = false,
}: ResourceManagerProps) {
  const [records, setRecords] = useState<ResourceRecord[]>([]);
  const [form, setForm] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadRecords = async () => {
    try {
      setLoading(true);
      setError("");

      const response = useWorkingRuleAPI
        ? await workingRuleAPI.getAll()
        : await resourceAPI.getAll(endpoint);

      const result = response.data?.data ?? response.data;
      setRecords(Array.isArray(result) ? result : []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, [endpoint, useWorkingRuleAPI]);

  const resetForm = () => {
    setForm({});
    setEditingId(null);
    setShowForm(false);
  };

  const saveRecord = async (event: React.FormEvent) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      const payload: Record<string, unknown> = { ...form };

      if (useWorkingRuleAPI) {
        if (editingId) {
          await workingRuleAPI.update(editingId, payload);
        } else {
          await workingRuleAPI.create(payload);
        }
      } else if (editingId) {
        await resourceAPI.update(endpoint, editingId, payload);
      } else {
        await resourceAPI.create(endpoint, payload);
      }

      resetForm();
      await loadRecords();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const editRecord = (record: ResourceRecord) => {
    const values: Record<string, string> = {};

    fields.forEach((field) => {
      const value = record[field];
      values[field] =
        typeof value === "string" || typeof value === "number"
          ? String(value)
          : "";
    });

    setForm(values);
    setEditingId(record._id);
    setShowForm(true);
  };

  const deleteRecord = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this record?")) {
      return;
    }

    try {
      if (useWorkingRuleAPI) {
        await workingRuleAPI.delete(id);
      } else {
        await resourceAPI.delete(endpoint, id);
      }

      await loadRecords();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const columns: Column<ResourceRecord>[] = fields.map((field) => ({
    key: field,
    label: field.replace(/([A-Z])/g, " $1"),
    render: (record) => {
      const value = record[field];
      return value === undefined || value === null
        ? "-"
        : typeof value === "object"
          ? JSON.stringify(value)
          : String(value);
    },
  }));

  return (
    <MainLayout title={title}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {title}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage your {title.toLowerCase()}.
            </p>
          </div>

          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus size={18} />
            Add New
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {showForm && (
          <form
            onSubmit={saveRecord}
            className="rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div className="mb-5 flex items-center justify-between">
              <h3 className="font-semibold">
                {editingId ? "Edit record" : "Add new record"}
              </h3>

              <button type="button" onClick={resetForm}>
                <X size={20} />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {fields.map((field) => (
                <label key={field} className="space-y-2">
                  <span className="text-sm font-medium capitalize text-slate-700">
                    {field.replace(/([A-Z])/g, " $1")}
                  </span>

                  <input
                    required={field === "name"}
                    value={form[field] ?? ""}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        [field]: event.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm"
                    placeholder={`Enter ${field}`}
                  />
                </label>
              ))}
            </div>

            <div className="mt-5 flex gap-3">
              <button
                disabled={saving}
                className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>

              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <DataTable
          columns={columns}
          data={records}
          loading={loading}
          onEdit={editRecord}
          onDelete={deleteRecord}
        />
      </div>
    </MainLayout>
  );
}
