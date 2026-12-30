"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowUpRight,
  Cctv,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Radio,
  Upload,
  XCircle,
} from "lucide-react";
import InputForm from "@/components/InputForm";
import { SeverityBadge } from "@/components/saferoute/StatusBadges";
import {
  BACKEND_URL,
  fetchCamerasWithFallback,
  formatShortDate,
} from "@/lib/geo";

type LatestDetection = {
  id: string;
  camera_id: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  confidence: number;
  confidence_pct: number;
  severity: string;
  timestamp: string;
  image_url: string;
  maps_link: string;
  supabase_saved: boolean;
  n8n_dispatched: boolean;
  n8n_delivered: boolean;
  n8n_status_code: number | null;
  n8n_response: string;
  video_path: string;
};

export default function UploadVideoPage() {
  const [selectedCameraCode, setSelectedCameraCode] = useState<string>("");
  const [uploadedVideo, setUploadedVideo] = useState<string>("");

  const camerasQuery = useQuery({
    queryKey: ["cameras"],
    queryFn: fetchCamerasWithFallback,
  });

  const cameras = camerasQuery.data?.items || [];
  const selectedCamera = cameras.find((c) => c.code === selectedCameraCode);

  const detectionQuery = useQuery({
    queryKey: ["latest-detection", uploadedVideo],
    queryFn: async (): Promise<LatestDetection | null> => {
      const qs = uploadedVideo
        ? `?video=${encodeURIComponent(uploadedVideo)}`
        : "";
      const res = await fetch(`${BACKEND_URL}/api/v1/public/latest-detection${qs}`, {
        cache: "no-store",
      });
      if (!res.ok) return null;
      const json = await res.json();
      return json?.detection || null;
    },
    refetchInterval: uploadedVideo ? 2000 : false,
  });

  const detection = detectionQuery.data || null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 inline-flex items-center gap-2">
            <Upload className="h-6 w-6 text-red-600" />
            Upload &amp; Analyze Video
          </h1>
          <p className="text-sm text-slate-600">
            Upload a CCTV clip or image to run YOLOv8 accident detection
          </p>
        </div>
      </div>

      {/* Optional Camera ID / Location Reference */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="camera-select"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              <Cctv className="h-3.5 w-3.5 text-blue-600" />
              Camera ID (Optional Reference)
            </label>
            <select
              id="camera-select"
              value={selectedCameraCode}
              onChange={(e) => setSelectedCameraCode(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
            >
              <option value="">— Default (CAM-DVG-01) —</option>
              {cameras.map((cam) => (
                <option key={cam.id} value={cam.code}>
                  {cam.code} — {cam.name}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
            {selectedCamera ? (
              <div className="space-y-0.5">
                <p className="font-semibold text-slate-900">
                  {selectedCamera.address}
                </p>
                <p className="font-mono text-[11px] text-slate-500">
                  {selectedCamera.latitude.toFixed(5)},{" "}
                  {selectedCamera.longitude.toFixed(5)} • Zone:{" "}
                  {selectedCamera.zone}
                </p>
              </div>
            ) : (
              <div>
                <p className="font-semibold text-slate-800">
                  Location Note (Optional)
                </p>
                <p className="mt-0.5">
                  Select a registered CCTV camera to attach its GPS coordinates
                  to the uploaded clip and n8n alert.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Main Upload & YOLOv8 Detection Card (reusing existing InputForm) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-lg font-bold text-slate-900">
            CCTV Video Analysis
          </h2>
          <p className="text-xs text-slate-500">
            Detections at or above{" "}
            <span className="font-semibold text-slate-700">35% confidence</span>{" "}
            are automatically saved locally, logged to Supabase, and dispatched
            to n8n (60s cooldown per camera).
          </p>
        </div>

        <InputForm
          selectedCamera={
            selectedCamera
              ? {
                  code: selectedCamera.code,
                  latitude: selectedCamera.latitude,
                  longitude: selectedCamera.longitude,
                  address: selectedCamera.address,
                  city: "Davangere",
                }
              : null
          }
          onVideoUploaded={(name) => setUploadedVideo(name)}
        />

        <div className="rounded-lg border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs text-blue-800 flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <p>
            Processed video streams are served live from{" "}
            <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px]">
              /api/v1/public/upload-video
            </code>{" "}
            and{" "}
            <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px]">
              /api/v1/public/show-video/static/videos/&lt;filename&gt;
            </code>
            . Make sure the Flask backend is running on port{" "}
            <span className="font-semibold">8080</span>.
          </p>
        </div>
      </section>

      {/* Detected Incident Details Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 inline-flex items-center gap-2">
              <Activity className="h-5 w-5 text-red-600" />
              Detected Incident Details
            </h2>
            <p className="text-xs text-slate-500">
              Live metadata from the latest validated YOLOv8 detection (threshold
              ≥ 35%).
            </p>
          </div>
          {detection && (
            <Link
              href={
                detection.id
                  ? `/dashboard/accident/${detection.id}`
                  : "/dashboard/all-datas"
              }
              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 transition"
            >
              View Full Details
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {!detection ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 py-10 text-center px-4">
            <Clock className="h-8 w-8 text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              {uploadedVideo
                ? "Analyzing video stream — waiting for detection ≥ 35%..."
                : "No detection recorded for this session yet"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Upload and submit a CCTV clip above. Once an accident frame passes
              the 35% threshold, details will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Confidence */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Confidence
              </p>
              <p className="text-2xl font-black text-slate-900">
                {detection.confidence_pct.toFixed(1)}%
              </p>
              <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-red-600"
                  style={{
                    width: `${Math.min(100, Math.max(0, detection.confidence_pct))}%`,
                  }}
                />
              </div>
            </div>

            {/* Severity */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Severity
              </p>
              <div>
                <SeverityBadge severity={detection.severity} />
              </div>
              <p className="text-xs text-slate-500">
                {formatShortDate(detection.timestamp)}
              </p>
            </div>

            {/* Camera ID */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Camera ID
              </p>
              <p className="font-mono text-base font-bold text-slate-900">
                {detection.camera_id}
              </p>
              <p className="text-xs text-slate-500">
                {detection.supabase_saved
                  ? "Logged to Supabase"
                  : "Supabase write skipped"}
              </p>
            </div>

            {/* Location / Coordinates */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-1.5 sm:col-span-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Location / Coordinates
              </p>
              <p className="text-sm font-semibold text-slate-900">
                {detection.address}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-mono">
                  <MapPin className="h-3.5 w-3.5 text-red-500" />
                  {detection.latitude.toFixed(5)},{" "}
                  {detection.longitude.toFixed(5)}
                </span>
                {detection.maps_link && (
                  <a
                    href={detection.maps_link}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-red-600 hover:underline"
                  >
                    Open Google Maps ↗
                  </a>
                )}
              </div>
            </div>

            {/* n8n Dispatch Status */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 inline-flex items-center gap-1">
                <Radio className="h-3.5 w-3.5 text-orange-600" />
                n8n Alert Dispatch
              </p>
              <div>
                {detection.n8n_delivered ?? detection.n8n_dispatched ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Delivered
                    {detection.n8n_status_code
                      ? ` (HTTP ${detection.n8n_status_code})`
                      : ""}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                    <XCircle className="h-3.5 w-3.5" />
                    Not Delivered
                    {detection.n8n_status_code
                      ? ` (HTTP ${detection.n8n_status_code})`
                      : ""}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 line-clamp-2 break-words">
                {detection.n8n_response ||
                  "Parallel SMS & automated call webhook"}
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
