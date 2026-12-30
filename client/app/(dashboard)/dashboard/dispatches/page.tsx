"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  MessageSquare,
  Phone,
  Radio,
  Shield,
  Siren,
} from "lucide-react";
import { fetchDispatchesWithFallback, formatShortDate } from "@/lib/geo";
import { FacilityType } from "@/types/saferoute";
import {
  DataSourceBadge,
  DeliveryBadge,
} from "@/components/saferoute/StatusBadges";
import { cn } from "@/lib/clsxTwMerge";

export default function DispatchesPage() {
  const [agencyFilter, setAgencyFilter] = useState<"all" | FacilityType>("all");
  const [channelFilter, setChannelFilter] = useState<
    "all" | "SMS" | "Automated Call"
  >("all");

  const { data, isLoading } = useQuery({
    queryKey: ["dispatches"],
    queryFn: fetchDispatchesWithFallback,
  });

  const logs = data?.items || [];
  const filtered = useMemo(() => {
    return logs.filter((log) => {
      const okAgency = agencyFilter === "all" || log.agency === agencyFilter;
      const okChannel =
        channelFilter === "all" || log.channel === channelFilter;
      return okAgency && okChannel;
    });
  }, [logs, agencyFilter, channelFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 inline-flex items-center gap-2">
            <Radio className="h-6 w-6 text-orange-600" />
            Parallel Dispatch Logs (n8n)
          </h1>
          <p className="text-sm text-slate-600">
            Webhook execution audit trail for simultaneous SMS &amp; automated
            voice calls to Ambulance, Hospital, and Police.
          </p>
        </div>
        <DataSourceBadge isFallback={Boolean(data?.isFallback)} />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {(["all", "ambulance", "hospital", "police"] as const).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAgencyFilter(a)}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize transition",
                agencyFilter === a
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              )}
            >
              {a === "all" ? "All Agencies" : a}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {(["all", "SMS", "Automated Call"] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChannelFilter(ch)}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-xs font-semibold transition",
                channelFilter === ch
                  ? "border-red-600 bg-red-600 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              )}
            >
              {ch === "all" ? "All Channels" : ch}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Timestamp</th>
                <th className="px-4 py-3 font-semibold">Incident</th>
                <th className="px-4 py-3 font-semibold">Agency</th>
                <th className="px-4 py-3 font-semibold">Channel</th>
                <th className="px-4 py-3 font-semibold">Recipient</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Latency</th>
                <th className="px-4 py-3 font-semibold">n8n Exec</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Loading dispatch logs...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No dispatch logs match the selected filter.
                  </td>
                </tr>
              ) : (
                filtered.map((log) => {
                  const Icon =
                    log.agency === "ambulance"
                      ? Siren
                      : log.agency === "hospital"
                      ? Building2
                      : Shield;
                  return (
                    <tr key={log.id} className="hover:bg-slate-50 transition">
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatShortDate(log.timestamp)}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/dashboard/accident/${log.accidentId}`}
                          className="font-mono text-xs font-semibold text-red-600 hover:underline"
                        >
                          {log.accidentId.slice(0, 12)}...
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold capitalize text-slate-800">
                          <Icon className="h-3.5 w-3.5 text-slate-500" />
                          <div>
                            <p>{log.agency}</p>
                            <p className="font-normal text-[11px] text-slate-500">
                              {log.facilityName}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                          {log.channel === "SMS" ? (
                            <MessageSquare className="h-3.5 w-3.5 text-blue-500" />
                          ) : (
                            <Phone className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                          {log.channel}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {log.recipient}
                      </td>
                      <td className="px-4 py-3">
                        <DeliveryBadge status={log.status} />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {log.latencyMs} ms
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                        {log.webhookId}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
