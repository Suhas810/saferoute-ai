"use client";

import React, { useMemo, useState } from "react";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  useReactTable,
} from "@tanstack/react-table";
import Link from "next/link";
import { ArrowUpRight, MapPin, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { AccidentRecord } from "@/types/saferoute";
import { fetchAccidentsWithFallback, formatShortDate } from "@/lib/geo";
import {
  AgencyPill,
  DataSourceBadge,
  SeverityBadge,
} from "@/components/saferoute/StatusBadges";

export default function OgDataTable() {
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState<string>("all");

  const { data, isLoading } = useQuery({
    queryKey: ["accidents"],
    queryFn: fetchAccidentsWithFallback,
  });

  const sortedAccidents = useMemo(() => {
    const items = data?.items || [];
    const q = search.trim().toLowerCase();
    return [...items]
      .filter((item) => {
        const matchesSeverity =
          severityFilter === "all" ||
          item.severity.toLowerCase() === severityFilter;
        const matchesQuery =
          !q ||
          item.id.toLowerCase().includes(q) ||
          item.cameraId.toLowerCase().includes(q) ||
          item.address.toLowerCase().includes(q) ||
          item.city.toLowerCase().includes(q);
        return matchesSeverity && matchesQuery;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [data, search, severityFilter]);

  const columns = useMemo<ColumnDef<AccidentRecord, any>[]>(
    () => [
      {
        accessorKey: "id",
        header: () => <span>ID</span>,
        cell: (info) => (
          <span className="font-mono text-xs text-slate-700">
            {String(info.getValue()).slice(0, 8)}...
          </span>
        ),
      },
      {
        accessorKey: "date",
        header: () => <span>Date &amp; Time</span>,
        cell: (info) => (
          <span className="whitespace-nowrap text-xs text-slate-700">
            {formatShortDate(String(info.getValue()))}
          </span>
        ),
      },
      {
        accessorKey: "cameraId",
        header: () => <span>Camera ID</span>,
        cell: (info) => (
          <span className="inline-flex rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
            {info.getValue()}
          </span>
        ),
      },
      {
        id: "location",
        header: () => <span>Location</span>,
        cell: ({ row }) => {
          const acc = row.original;
          return (
            <div className="min-w-[210px] space-y-0.5">
              <p className="text-xs font-medium text-slate-900 line-clamp-1">
                {acc.address}
              </p>
              <p className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                <MapPin className="h-3 w-3 text-red-500" />
                {acc.latitude.toFixed(4)}, {acc.longitude.toFixed(4)}
              </p>
            </div>
          );
        },
      },
      {
        accessorKey: "confidence",
        header: () => <span>Confidence %</span>,
        cell: (info) => {
          const val = Number(info.getValue() || 0);
          return (
            <div className="w-24">
              <span className="text-xs font-bold text-slate-800">
                {val.toFixed(1)}%
              </span>
              <div className="mt-1 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-red-600"
                  style={{ width: `${Math.min(100, Math.max(0, val))}%` }}
                />
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "severity",
        header: () => <span>Severity</span>,
        cell: (info) => <SeverityBadge severity={String(info.getValue())} />,
      },
      {
        id: "dispatchStatus",
        header: () => <span>Dispatch Status</span>,
        cell: ({ row }) => {
          const d = row.original.dispatchStatus;
          return (
            <div className="flex items-center gap-1">
              <AgencyPill agency="ambulance" status={d.ambulance.call} />
              <AgencyPill agency="hospital" status={d.hospital.call} />
              <AgencyPill agency="police" status={d.police.call} />
            </div>
          );
        },
      },
      {
        id: "details",
        header: () => <span>View Details</span>,
        cell: ({ row }) => (
          <Link
            href={`/dashboard/accident/${row.original.id}`}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 transition"
          >
            View Details
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        ),
      },
    ],
    []
  );

  const table = useReactTable({
    data: sortedAccidents,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  if (isLoading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading accident records...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            All Accidents
          </h1>
          <p className="text-sm text-slate-600">
            Validated incidents with GPS coordinates, confidence scores, and
            parallel emergency dispatch status.
          </p>
        </div>
        <DataSourceBadge isFallback={Boolean(data?.isFallback)} />
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID, camera, or address..."
            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
          />
        </div>
        <div className="flex items-center gap-2">
          <label
            htmlFor="severity-filter"
            className="text-xs font-semibold text-slate-600"
          >
            Severity:
          </label>
          <select
            id="severity-filter"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-red-500"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="moderate">Moderate</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th key={header.id} className="px-4 py-3 font-semibold whitespace-nowrap">
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-slate-100">
              {table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    No accidents match your filter.
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3 align-middle">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-medium hover:bg-slate-100 disabled:opacity-40"
              onClick={() => table.setPageIndex(0)}
              disabled={!table.getCanPreviousPage()}
            >
              First
            </button>
            <button
              type="button"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-medium hover:bg-slate-100 disabled:opacity-40"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              Prev
            </button>
            <button
              type="button"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-medium hover:bg-slate-100 disabled:opacity-40"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              Next
            </button>
            <button
              type="button"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-medium hover:bg-slate-100 disabled:opacity-40"
              onClick={() => table.setPageIndex(table.getPageCount() - 1)}
              disabled={!table.getCanNextPage()}
            >
              Last
            </button>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={table.getState().pagination.pageSize}
              onChange={(e) => table.setPageSize(Number(e.target.value))}
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-medium"
            >
              {[10, 20, 30, 50].map((pageSize) => (
                <option key={pageSize} value={pageSize}>
                  Show {pageSize}
                </option>
              ))}
            </select>
            <span className="font-semibold">
              Page {table.getState().pagination.pageIndex + 1} of{" "}
              {Math.max(1, table.getPageCount())}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
