import React, { useLayoutEffect, useMemo, useRef, useState } from "react";

const niceMax = (v) => {
  if (v <= 4) return 4;
  const step = Math.pow(10, Math.floor(Math.log10(v)));
  const n = Math.ceil(v / step);
  const m = n <= 2 ? 2 : n <= 4 ? 4 : n <= 5 ? 5 : 10;
  return m * step;
};

/**
 * Line chart: current period (lime line + soft fill) vs previous period
 * (dashed grey). Hover/focus shows a tooltip for the day; the peak is
 * annotated when `annotatePeak` is set.
 */
export const LineChart = ({ current, previous, labels, height = 180, unit = "orders", tooltipTitle, tooltipCompare, annotatePeak = false, ticks = 4 }) => {
  const ref = useRef(null);
  const boxRef = useRef(null);
  const [hover, setHover] = useState(null);
  // Draw at the real pixel width so axis text stays a readable 11px.
  const [W, setW] = useState(640);
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setW(Math.max(240, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = height;
  const pad = { l: 28, r: 12, t: 16, b: 26 };
  const n = current.length;
  const max = niceMax(Math.max(1, ...current, ...(previous || [])));
  const x = (i) => pad.l + (n === 1 ? 0 : (i * (W - pad.l - pad.r)) / (n - 1));
  const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const path = (vals) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${path(current)} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const peak = useMemo(() => current.reduce((best, v, i) => (v > current[best] ? i : best), 0), [current]);
  const labelEvery = Math.max(1, Math.ceil(n / 7));
  const active = hover ?? (annotatePeak ? peak : null);

  const onMove = (e) => {
    const rect = ref.current.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (n - 1));
    setHover(Math.min(n - 1, Math.max(0, i)));
  };

  return (
    <div ref={boxRef} className="relative">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={`${unit} per day`}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id="rx-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#8FE600" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#8FE600" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const v = (max / ticks) * i;
          return (
            <g key={i}>
              <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#ECECE8" />
              <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#737373">
                {Math.round(v)}
              </text>
            </g>
          );
        })}
        <path d={area} fill="url(#rx-fill)" />
        {previous && <path d={path(previous)} fill="none" stroke="#9A9A96" strokeWidth="1.6" strokeDasharray="4 4" />}
        <path d={path(current)} fill="none" stroke="#8FE600" strokeWidth="2.4" strokeLinejoin="round" />
        {labels.map((l, i) =>
          i % labelEvery === 0 || i === n - 1 ? (
            <text key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="#737373">
              {l}
            </text>
          ) : null
        )}
        {active !== null && (
          <g>
            <line x1={x(active)} x2={x(active)} y1={pad.t} y2={y(0)} stroke="#D6D6D2" />
            <circle cx={x(active)} cy={y(current[active])} r="5" fill="#fff" stroke="#8FE600" strokeWidth="2.4" />
          </g>
        )}
      </svg>
      {active !== null && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs shadow-sm"
          style={{ left: `${(x(active) / W) * 100}%`, top: `${(y(current[active]) / H) * 100}%`, marginTop: -10 }}
        >
          {tooltipTitle && <p className="text-[11px] text-gray">{tooltipTitle(active)}</p>}
          <p className="whitespace-nowrap font-semibold text-black">
            {current[active]} {unit}
          </p>
          {previous && tooltipCompare && <p className="whitespace-nowrap text-[11px] text-gray">{tooltipCompare(active, previous[active])}</p>}
        </div>
      )}
    </div>
  );
};

export const ChartLegend = ({ current, previous }) => (
  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray">
    <span className="flex items-center gap-2">
      <span className="h-0.5 w-4 rounded bg-brand" aria-hidden="true" /> {current}
    </span>
    {previous && (
      <span className="flex items-center gap-2">
        <span className="w-4 border-t-2 border-dashed border-[#9A9A96]" aria-hidden="true" /> {previous}
      </span>
    )}
  </div>
);

/** Labelled horizontal bars ("Al Rawdah … 64 · 21%"). */
export const BarList = ({ rows, tone = "lime", format = (r) => `${r.value} · ${r.share}%`, empty = "Nothing to show for this period." }) => {
  if (!rows.length) return <p className="py-6 text-center text-[13px] text-gray">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1.5 flex justify-between gap-3 text-[13px]">
            <span className="truncate text-black">{r.label}</span>
            <span className="shrink-0 text-gray">{format(r)}</span>
          </div>
          <div className="h-2 rounded-full bg-canvas">
            <div className={`h-2 rounded-full ${tone === "red" ? "bg-alert" : "bg-brand"}`} style={{ width: `${Math.max(4, (r.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
};

/** "↑ 22%" / "↓ 4 min" delta, coloured by whether the change is good. */
export const Delta = ({ value, suffix = "%", goodWhenUp = true, className = "" }) => {
  if (value === null || value === undefined || value === 0) return null;
  const up = value > 0;
  const good = value === 0 ? true : up === goodWhenUp;
  return (
    <span className={`text-xs font-semibold ${good ? "text-brand-ink" : "text-alert"} ${className}`}>
      {value === 0 ? "" : up ? "↑" : "↓"} {Math.abs(value)}
      {suffix}
    </span>
  );
};
