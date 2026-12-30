"use client";

import React, { useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Cctv,
  MapPin,
  Radio,
} from "lucide-react";
import CustomChart from "@/components/charts/CustomChart";
import {
  AgencyPill,
  DataSourceBadge,
  DeliveryBadge,
  SeverityBadge,
} from "@/components/saferoute/StatusBadges";
import {
  fetchAccidentsWithFallback,
  fetchCamerasWithFallback,
  fetchFacilitiesWithFallback,
  formatShortDate,
} from "@/lib/geo";

const SafeRouteMap = dynamic(
  () => import("@/components/saferoute/SafeRouteMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[440px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500">
        Loading OpenStreetMap grid...
      </div>
    ),
  }
);

export default function DashboardPage() {
  const accidentsQuery = useQuery({
    queryKey: ["accidents"],
    queryFn: fetchAccidentsWithFallback,
  });
  const camerasQuery = useQuery({
    queryKey: ["cameras"],
    queryFn: fetchCamerasWithFallback,
  });
  const facilitiesQuery = useQuery({
    queryKey: ["facilities"],
    queryFn: fetchFacilitiesWithFallback,
  });

  const accidents = accidentsQuery.data?.items || [];
  const cameras = camerasQuery.data?.items || [];
  const facilities = facilitiesQuery.data?.items || [];

  const isFallback =
    Boolean(accidentsQuery.data?.isFallback) ||
    Boolean(camerasQuery.data?.isFallback);

  const kpis = useMemo(() => {
    const totalIncidents = accidents.length;
    const activeDispatches = accidents.filter((a) =>
      ["dispatched", "acknowledged", "pending"].includes(
        a.dispatchStatus.overall.toLowerCase()
      )
    ).length;
    const avgConfidence =
      totalIncidents > 0
        ? accidents.reduce((sum, a) => sum + a.confidence, 0) / totalIncidents
        : 0;
    const onlineCameras = cameras.filter((c) => c.status === "Online").length;
    return {
      totalIncidents,
      activeDispatches,
      avgConfidence,
      onlineCameras,
      totalCameras: cameras.length,
    };
  }, [accidents, cameras]);

  const recentIncidents = useMemo(() => {
    return [...accidents]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5);
  }, [accidents]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            SafeRoute AI Command Overview
          </h1>
          <p className="text-sm text-slate-600">
            Real-time collision monitoring, PostGIS spatial context &amp; n8n
            parallel emergency dispatch.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DataSourceBadge isFallback={isFallback} />
          <Link
            href="/dashboard/map"
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 transition"
          >
            <MapPin className="h-3.5 w-3.5" />
            Open Live Map
          </Link>
        </div>
      </div>

      {/* Top Row: 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Incidents
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-black text-slate-900">
            {kpis.totalIncidents}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Validated YOLOv8 events logged
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Active Dispatches
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <Radio className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-black text-slate-900">
            {kpis.activeDispatches}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Parallel n8n alerts in progress
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Avg. Confidence Score
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Activity className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-black text-slate-900">
            {kpis.avgConfidence.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Threshold minimum: 70.0%
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Online Cameras
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Cctv className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-black text-slate-900">
            {kpis.onlineCameras}
            <span className="text-base font-semibold text-slate-400">
              {" "}
              / {kpis.totalCameras}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Active CCTV GPS grid nodes
          </p>
        </div>
      </div>

      {/* Main Interactive Map */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Location-Centric Incident Map
            </h2>
            <p className="text-xs text-slate-500">
              OpenStreetMap layer plotting accidents, CCTV cameras, hospitals,
              ambulances, and police stations.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-red-600" /> Accident
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-blue-600" /> Camera
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-emerald-600" /> Hospital
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-orange-600" /> Ambulance
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-indigo-600" /> Police
            </span>
          </div>
        </div>

        <SafeRouteMap
          accidents={accidents}
          cameras={cameras}
          facilities={facilities}
          heightClassName="h-[440px]"
        />
      </section>

      {/* Bottom Row: Monthly Chart + Recent Validated Incidents */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Accidents Overview (Monthly)
              </h2>
              <p className="text-xs text-slate-500">
                Aggregated validated detections per month
              </p>
            </div>
          </div>
          <CustomChart datas={accidents} />
        </section>

        <section className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Recent Validated Incidents
              </h2>
              <p className="text-xs text-slate-500">
                Latest detections with dispatch status
              </p>
            </div>
            <Link
              href="/dashboard/all-datas"
              className="text-xs font-semibold text-red-600 hover:underline inline-flex items-center gap-0.5"
            >
              View all <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {recentIncidents.map((acc) => (
              <Link
                key={acc.id}
                href={`/dashboard/accident/${acc.id}`}
                className="block rounded-lg border border-slate-200 p-3.5 hover:border-red-300 hover:bg-red-50/20 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {acc.address}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {acc.cameraId} • {formatShortDate(acc.date)}
                    </p>
                  </div>
                  <SeverityBadge severity={acc.severity} />
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <AgencyPill
                      agency="ambulance"
                      status={acc.dispatchStatus.ambulance.call}
                    />
                    <AgencyPill
                      agency="hospital"
                      status={acc.dispatchStatus.hospital.call}
                    />
                    <AgencyPill
                      agency="police"
                      status={acc.dispatchStatus.police.call}
                    />
                  </div>
                  <DeliveryBadge status={acc.dispatchStatus.overall} />
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
