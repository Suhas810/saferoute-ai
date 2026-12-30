"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  MapPin,
  Phone,
  Shield,
  Siren,
} from "lucide-react";
import { fetchFacilitiesWithFallback } from "@/lib/geo";
import { FacilityType } from "@/types/saferoute";
import { DataSourceBadge } from "@/components/saferoute/StatusBadges";
import { cn } from "@/lib/clsxTwMerge";

export default function FacilitiesPage() {
  const [filter, setFilter] = useState<"all" | FacilityType>("all");

  const { data, isLoading } = useQuery({
    queryKey: ["facilities"],
    queryFn: fetchFacilitiesWithFallback,
  });

  const facilities = data?.items || [];
  const filtered = useMemo(() => {
    if (filter === "all") return facilities;
    return facilities.filter((f) => f.type === filter);
  }, [facilities, filter]);

  const tabs: { key: "all" | FacilityType; label: string; count: number }[] = [
    { key: "all", label: "All Facilities", count: facilities.length },
    {
      key: "hospital",
      label: "Hospitals",
      count: facilities.filter((f) => f.type === "hospital").length,
    },
    {
      key: "ambulance",
      label: "Ambulances",
      count: facilities.filter((f) => f.type === "ambulance").length,
    },
    {
      key: "police",
      label: "Police Stations",
      count: facilities.filter((f) => f.type === "police").length,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 inline-flex items-center gap-2">
            <Building2 className="h-6 w-6 text-emerald-600" />
            Emergency Facilities
          </h1>
          <p className="text-sm text-slate-600">
            PostGIS-indexed hospitals, 108 ambulance depots, and police stations
            around Davangere.
          </p>
        </div>
        <DataSourceBadge isFallback={Boolean(data?.isFallback)} />
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition",
              filter === tab.key
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            )}
          >
            {tab.label}
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px]",
                filter === tab.key
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              )}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Facility</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">Address &amp; GPS</th>
                <th className="px-4 py-3 font-semibold">Capacity Note</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Loading facilities...
                  </td>
                </tr>
              ) : (
                filtered.map((fac) => {
                  const Icon =
                    fac.type === "ambulance"
                      ? Siren
                      : fac.type === "hospital"
                      ? Building2
                      : Shield;
                  const typeStyle =
                    fac.type === "ambulance"
                      ? "bg-orange-50 text-orange-700 border-orange-200"
                      : fac.type === "hospital"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-indigo-50 text-indigo-700 border-indigo-200";
                  return (
                    <tr key={fac.id} className="hover:bg-slate-50 transition">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {fac.name}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize",
                            typeStyle
                          )}
                        >
                          <Icon className="h-3 w-3" />
                          {fac.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs text-slate-700">
                          <Phone className="h-3 w-3 text-slate-400" />
                          {fac.phone}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs text-slate-700">{fac.address}</p>
                        <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                          <MapPin className="h-3 w-3 text-slate-400" />
                          {fac.latitude.toFixed(5)}, {fac.longitude.toFixed(5)}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {fac.capacityNote}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                            fac.available
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-amber-200 bg-amber-50 text-amber-700"
                          )}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              fac.available ? "bg-emerald-500" : "bg-amber-500"
                            )}
                          />
                          {fac.available ? "Ready" : "Busy"}
                        </span>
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
