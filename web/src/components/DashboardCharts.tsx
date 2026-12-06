import React, { useMemo, useState } from "react";
import { CATEGORY_META, ObservationCategory, ObservationRecord } from "../types";

export const ActivityTrendChart: React.FC<{ observations: ObservationRecord[] }> = ({
  observations
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const buckets = useMemo(() => {
    const now = Date.now();
    const dayMs = 86_400_000;
    const days = Array.from({ length: 7 }, (_, i) => {
      const daysAgo = 6 - i;
      const d = new Date(now - daysAgo * dayMs);
      const label = d.toLocaleDateString("en-US", { weekday: "short", day: "numeric" });
      const items = observations.filter((o) => {
        const diffDays = Math.floor((now - o.createdEpochMs) / dayMs);
        return diffDays === daysAgo;
      });
      return {
        label,
        total: items.length,
        verified: items.filter((o) => o.reviewStatus === "HUMAN_VERIFIED").length,
        pending: items.filter((o) => o.reviewStatus !== "HUMAN_VERIFIED").length
      };
    });
    return days;
  }, [observations]);

  const maxCount = Math.max(3, ...buckets.map((b) => b.total));
  const width = 560;
  const height = 195;
  const padLeft = 28;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 30;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const points = buckets.map((b, i) => {
    const x = padLeft + (i * chartW) / Math.max(1, buckets.length - 1);
    const y = padTop + chartH - (b.total / maxCount) * chartH;
    return { x, y, ...b };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`
      : "";

  return (
    <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E344B] pb-3.5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-cyan-400">
            Temporal Telemetry
          </p>
          <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
            Environmental Observation Activity (7-Day Window)
          </h2>
        </div>
        <div className="flex items-center gap-4 font-mono text-[11px] text-[#94A3B8]">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
            Reports Logged
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Pending Review
          </span>
        </div>
      </div>

      <div className="mt-4 w-full overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-52 w-full">
          <defs>
            <linearGradient id="echoActivityFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="echoActivityLine" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#10B981" />
              <stop offset="50%" stopColor="#06B6D4" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((ratio, idx) => {
            const y = padTop + chartH * (1 - ratio);
            const val = Math.round(maxCount * ratio);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#1E344B"
                  strokeDasharray="3 4"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  fill="#94A3B8"
                  fontSize="10"
                  fontFamily="JetBrains Mono"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {areaPath && <path d={areaPath} fill="url(#echoActivityFill)" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="url(#echoActivityLine)"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {points.map((p, i) => {
            const barH = (p.pending / maxCount) * (chartH * 0.65);
            return (
              <g
                key={p.label}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {p.pending > 0 && (
                  <rect
                    x={p.x - 6}
                    y={padTop + chartH - barH}
                    width={12}
                    height={barH}
                    rx={3}
                    fill="#F59E0B"
                    fillOpacity="0.38"
                  />
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={hoveredIdx === i ? 6 : 4.2}
                  fill="#060D16"
                  stroke="#22D3EE"
                  strokeWidth="2.2"
                />
                <text
                  x={p.x}
                  y={height - 8}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="10"
                  fontFamily="JetBrains Mono"
                >
                  {p.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {hoveredIdx !== null && points[hoveredIdx] && (
        <div className="mt-2 flex items-center justify-between rounded-lg border border-cyan-400/30 bg-[#0B1522] px-3.5 py-2 font-mono text-[11px]">
          <span className="text-white">{points[hoveredIdx].label}</span>
          <span className="text-cyan-300">
            Total: {points[hoveredIdx].total} · Verified: {points[hoveredIdx].verified} · Pending:{" "}
            {points[hoveredIdx].pending}
          </span>
        </div>
      )}
    </div>
  );
};

export const CategoryDistributionDonut: React.FC<{ observations: ObservationRecord[] }> = ({
  observations
}) => {
  const breakdown = useMemo(() => {
    const counts = new Map<ObservationCategory, number>();
    (Object.keys(CATEGORY_META) as ObservationCategory[]).forEach((c) => counts.set(c, 0));
    observations.forEach((o) => counts.set(o.category, (counts.get(o.category) ?? 0) + 1));

    const total = Math.max(1, observations.length);
    return (Object.keys(CATEGORY_META) as ObservationCategory[]).map((cat) => {
      const count = counts.get(cat) ?? 0;
      return {
        category: cat,
        label: CATEGORY_META[cat].label,
        shortLabel: CATEGORY_META[cat].shortLabel,
        color: CATEGORY_META[cat].color,
        count,
        percent: Math.round((count / total) * 100)
      };
    });
  }, [observations]);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const totalCount = observations.length;

  let cumulativeOffset = 0;

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 shadow-md">
      <div className="border-b border-[#1E344B] pb-3.5">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-violet-400">
          Signal Taxonomy
        </p>
        <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
          Category Distribution
        </h2>
      </div>

      <div className="my-4 flex flex-col items-center gap-6 sm:flex-row">
        <div className="relative h-40 w-40 flex-shrink-0">
          <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
            <circle
              cx="72"
              cy="72"
              r={radius}
              fill="none"
              stroke="#16293E"
              strokeWidth="16"
            />
            {breakdown.map((slice) => {
              if (slice.count === 0 || totalCount === 0) return null;
              const segLen = (slice.count / totalCount) * circumference;
              const offset = cumulativeOffset;
              cumulativeOffset += segLen;
              return (
                <circle
                  key={slice.category}
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth="16"
                  strokeDasharray={`${Math.max(2, segLen - 2)} ${circumference}`}
                  strokeDashoffset={-offset}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-display text-2xl font-bold text-white">{totalCount}</span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
              Records
            </span>
          </div>
        </div>

        <div className="w-full space-y-2.5">
          {breakdown.map((item) => (
            <div
              key={item.category}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 flex-shrink-0 rounded-sm"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate text-[#F1F5F9]">{item.shortLabel}</span>
              </div>
              <span className="font-mono text-[11px] text-[#94A3B8]">
                {item.count} ({item.percent}%)
              </span>
            </div>
          ))}
        </div>
      </div>

      <p className="border-t border-[#1E344B] pt-2.5 text-[11px] text-[#94A3B8]">
        Computed directly from active live and controlled-sample session records.
      </p>
    </div>
  );
};
