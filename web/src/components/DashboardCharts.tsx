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
  const height = 190;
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
    <div className="rounded-lg border border-[#31433B] bg-[#1D2C28] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#31433B] pb-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#78A88A]">
            Temporal Telemetry
          </p>
          <h2 className="font-display text-base font-semibold text-[#F0F4EF]">
            Environmental Observation Activity (7-Day Window)
          </h2>
        </div>
        <div className="flex items-center gap-4 font-mono text-[11px] text-[#A0B1A7]">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#A6D6B5]" />
            Reports Logged
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#D9A65A]" />
            Pending Review
          </span>
        </div>
      </div>

      <div className="mt-4 w-full overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-52 w-full">
          <defs>
            <linearGradient id="echoActivityFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#78A88A" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#78A88A" stopOpacity="0.02" />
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
                  stroke="#31433B"
                  strokeDasharray="3 4"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  fill="#A0B1A7"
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
              stroke="#A6D6B5"
              strokeWidth="2.2"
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
                    rx={2}
                    fill="#D9A65A"
                    fillOpacity="0.32"
                  />
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={hoveredIdx === i ? 5.5 : 3.8}
                  fill="#101B19"
                  stroke="#A6D6B5"
                  strokeWidth="2"
                />
                <text
                  x={p.x}
                  y={height - 8}
                  textAnchor="middle"
                  fill="#A0B1A7"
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
        <div className="mt-2 flex items-center justify-between rounded-md border border-[#31433B] bg-[#172522] px-3 py-1.5 font-mono text-[11px]">
          <span className="text-[#F0F4EF]">{points[hoveredIdx].label}</span>
          <span className="text-[#A6D6B5]">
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
    <div className="flex h-full flex-col justify-between rounded-lg border border-[#31433B] bg-[#1D2C28] p-5">
      <div className="border-b border-[#31433B] pb-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#78A88A]">
          Signal Taxonomy
        </p>
        <h2 className="font-display text-base font-semibold text-[#F0F4EF]">
          Category Distribution
        </h2>
      </div>

      <div className="my-4 flex flex-col items-center gap-5 sm:flex-row">
        <div className="relative h-40 w-40 flex-shrink-0">
          <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
            <circle
              cx="72"
              cy="72"
              r={radius}
              fill="none"
              stroke="#253630"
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
            <span className="font-display text-2xl font-bold text-[#F0F4EF]">{totalCount}</span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#A0B1A7]">
              Records
            </span>
          </div>
        </div>

        <div className="w-full space-y-2">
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
                <span className="truncate text-[#F0F4EF]">{item.shortLabel}</span>
              </div>
              <span className="font-mono text-[11px] text-[#A0B1A7]">
                {item.count} ({item.percent}%)
              </span>
            </div>
          ))}
        </div>
      </div>

      <p className="border-t border-[#31433B] pt-2.5 text-[11px] text-[#A0B1A7]">
        Computed directly from active live and controlled-sample session records.
      </p>
    </div>
  );
};
