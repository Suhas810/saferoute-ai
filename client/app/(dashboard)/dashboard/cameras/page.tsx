"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Cctv, MapPin } from "lucide-react";
import { fetchCamerasWithFallback, formatShortDate } from "@/lib/geo";
import {
  CameraStatusBadge,
  DataSourceBadge,
} from "@/components/saferoute/StatusBadges";

export default function CamerasPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["cameras"],
    queryFn: fetchCamerasWithFallback,
  });

  const cameras = data?.items || [];
  const onlineCount = cameras.filter((c) => c.status === "Online").length;
  const degradedCount = cameras.filter((c) => c.status === "Degraded").length;
  const offlineCount = cameras.filter((c) => c.status === "Offline").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 inline-flex items-center gap-2">
            <Cctv className="h-6 w-6 text-blue-600" />
            Cameras &amp; GPS Grid
          </h1>
          <p className="text-sm text-slate-600">
            CCTV camera-to-GPS mapping used to geolocate accidents in PostGIS.
          </p>
        </div>
        <DataSourceBadge isFallback={Boolean(data?.isFallback)} />
      </div>

      {/* Mini Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="text-xs font-semibold uppercase text-emerald-700">
            Online
          </p>
          <p className="mt-1 text-2xl font-black text-emerald-900">
            {onlineCount}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
          <p className="text-xs font-semibold uppercase text-amber-700">
            Degraded
          </p>
          <p className="mt-1 text-2xl font-black text-amber-900">
            {degradedCount}
          </p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/60 p-4">
          <p className="text-xs font-semibold uppercase text-red-700">
            Offline
          </p>
          <p className="mt-1 text-2xl font-black text-red-900">{offlineCount}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Camera Code</th>
                <th className="px-4 py-3 font-semibold">Name / Zone</th>
                <th className="px-4 py-3 font-semibold">GPS Location</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Stream FPS</th>
                <th className="px-4 py-3 font-semibold">Last Heartbeat</th>
                <th className="px-4 py-3 font-semibold">Map</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Loading cameras...
                  </td>
                </tr>
              ) : (
                cameras.map((cam) => (
                  <tr key={cam.id} className="hover:bg-slate-50 transition">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-800">
                      {cam.code}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{cam.name}</p>
                      <p className="text-xs text-slate-500">{cam.zone}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs text-slate-700">{cam.address}</p>
                      <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                        <MapPin className="h-3 w-3 text-blue-600" />
                        {cam.latitude.toFixed(5)}, {cam.longitude.toFixed(5)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <CameraStatusBadge status={cam.status} />
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-700">
                      {cam.fps} FPS
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatShortDate(cam.lastHeartbeat)}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href="/dashboard/map"
                        className="text-xs font-semibold text-blue-600 hover:underline whitespace-nowrap"
                      >
                        View on Map
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
