
"use client";

import { Pencil, Trash2 } from "lucide-react";

export interface Column<T> {
  key: keyof T | string;
  label: string;
  render?: (row: T) => React.ReactNode;
}

interface DataTableProps<T extends { _id: string }> {
  columns: Column<T>[];
  data: T[];
  onEdit?: (row: T) => void;
  onDelete?: (id: string) => void;
  loading?: boolean;
  emptyMessage?: string;
}

export default function DataTable<T extends { _id: string }>({
  columns,
  data,
  onEdit,
  onDelete,
  loading = false,
  emptyMessage = "No records found.",
}: DataTableProps<T>) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[650px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {columns.map((column) => (
                <th key={String(column.key)} className="px-5 py-4 font-semibold">
                  {column.label}
                </th>
              ))}

              {(onEdit || onDelete) && (
                <th className="px-5 py-4 text-right font-semibold">
                  Actions
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td
                  colSpan={columns.length + (onEdit || onDelete ? 1 : 0)}
                  className="px-5 py-12 text-center text-slate-500"
                >
                  Loading records...
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (onEdit || onDelete ? 1 : 0)}
                  className="px-5 py-12 text-center text-slate-500"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row) => (
                <tr key={row._id} className="hover:bg-slate-50">
                  {columns.map((column) => {
                    const value = (row as Record<string, unknown>)[
                      String(column.key)
                    ];

                    return (
                      <td
                        key={String(column.key)}
                        className="px-5 py-4 text-slate-700"
                      >
                        {column.render
                          ? column.render(row)
                          : String(value ?? "-")}
                      </td>
                    );
                  })}

                  {(onEdit || onDelete) && (
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        {onEdit && (
                          <button
                            onClick={() => onEdit(row)}
                            className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                            aria-label="Edit"
                          >
                            <Pencil size={17} />
                          </button>
                        )}

                        {onDelete && (
                          <button
                            onClick={() => onDelete(row._id)}
                            className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                            aria-label="Delete"
                          >
                            <Trash2 size={17} />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
