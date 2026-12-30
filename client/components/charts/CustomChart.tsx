"use client";

import React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface DataItem {
  date: string;
}

interface AggregatedData {
  monthYear: string;
  count: number;
}

const aggregateDataByMonth = (data: DataItem[]): AggregatedData[] => {
  const monthlyData: Record<string, number> = {};

  data.forEach((item) => {
    const d = new Date(item.date);
    if (Number.isNaN(d.getTime())) return;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthlyData[key] = (monthlyData[key] || 0) + 1;
  });

  return Object.keys(monthlyData)
    .sort()
    .map((key) => {
      const [year, month] = key.split("-");
      const label = new Date(Number(year), Number(month) - 1).toLocaleString(
        "en-US",
        { month: "short", year: "2-digit" }
      );
      return { monthYear: label, count: monthlyData[key] };
    });
};

const CustomChart = ({ datas }: { datas: DataItem[] }) => {
  const final = aggregateDataByMonth(datas || []);

  if (final.length === 0) {
    return (
      <div className="flex h-[260px] items-center justify-center text-sm text-slate-500">
        No monthly incident data yet.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={final} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
        <defs>
          <linearGradient id="saferouteIncidentFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#dc2626" stopOpacity={0.25} />
            <stop offset="95%" stopColor="#dc2626" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="monthYear" tick={{ fontSize: 12, fill: "#475569" }} />
        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} />
        <Tooltip
          contentStyle={{
            borderRadius: "0.5rem",
            border: "1px solid #e2e8f0",
            fontSize: "12px",
          }}
        />
        <Area
          type="monotone"
          dataKey="count"
          name="Validated Incidents"
          stroke="#dc2626"
          strokeWidth={2.5}
          fill="url(#saferouteIncidentFill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
};

export default CustomChart;
