import { useMemo, useState } from 'react';
import { formatInrLakhs } from '../lib/emissions';
import {
  buildClusterSankeyData,
  buildRoiProjectionCurve,
  type RoiYearPoint,
} from '../lib/symbiosisEngine';
import type { DecarbCalculation } from '../lib/emissions';
import type { ExchangeContract, SymbiosisListing } from '../lib/types';

export function RoiPaybackChart({ calc }: { calc: DecarbCalculation }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const points = useMemo(() => buildRoiProjectionCurve(calc, 10), [calc]);

  const width = 640;
  const height = 240;
  const pad = { top: 20, right: 20, bottom: 32, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const vals = points.flatMap((p) => [p.netCashflowLakhs, p.netWithCarbonLakhs, 0]);
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals, 50);
  const span = Math.max(10, maxVal - minVal);

  const xOf = (idx: number) => pad.left + (idx / (points.length - 1)) * plotW;
  const yOf = (v: number) => pad.top + ((maxVal - v) / span) * plotH;

  const zeroY = yOf(0);
  const energyPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(p.netCashflowLakhs).toFixed(1)}`)
    .join(' ');
  const carbonPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(p.netWithCarbonLakhs).toFixed(1)}`)
    .join(' ');
  const areaPath = `${carbonPath} L ${xOf(points.length - 1).toFixed(1)} ${zeroY.toFixed(1)} L ${xOf(0).toFixed(1)} ${zeroY.toFixed(1)} Z`;

  const breakEven = points.find((p) => p.netCashflowLakhs >= 0);
  const active: RoiYearPoint = points[hoverIdx ?? points.length - 1];

  return (
    <div className="rounded-2xl bg-[#120B38] border-2 border-[#F8CA48]/45 p-5 mood-comic-card">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <h3 className="font-poster text-xl tracking-wide text-[#F8CA48]">
            10-YEAR ROI &amp; 2031 CARBON UPSIDE
          </h3>
          <p className="text-xs text-[#FDE9B6]/80 mt-0.5">
            Energy-only vs escalating CCTS carbon price (₹1,200 → ₹3,400/tCO₂e)
          </p>
        </div>
        <div className="text-right text-xs font-mono tabular-nums">
          <div className="text-[#D2F27D] font-bold">
            {active.label}: {formatInrLakhs(active.netWithCarbonLakhs)} net
          </div>
          <div className="text-[#FDE9B6]/75">
            {breakEven ? `Break-even: ${breakEven.label}` : 'Break-even > 10 yr'}
          </div>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="10-year cumulative ROI projection chart"
      >
        <defs>
          <linearGradient id="roiAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D2F27D" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#D2F27D" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = minVal + span * (1 - t);
          const y = pad.top + t * plotH;
          return (
            <g key={t}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="rgba(253,233,182,0.12)" />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fill="#FDE9B6"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                opacity="0.75"
              >
                {val >= 100 || val <= -100 ? `${(val / 100).toFixed(1)}Cr` : `${Math.round(val)}L`}
              </text>
            </g>
          );
        })}

        {/* Zero break-even axis */}
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={zeroY}
          y2={zeroY}
          stroke="rgba(248,202,72,0.65)"
          strokeDasharray="4 4"
        />

        <path d={areaPath} fill="url(#roiAreaGrad)" />
        <path d={energyPath} fill="none" stroke="#F8CA48" strokeWidth="2.4" />
        <path d={carbonPath} fill="none" stroke="#D2F27D" strokeWidth="2.8" />

        {points.map((p, idx) => {
          const cx = xOf(idx);
          const cy = yOf(p.netWithCarbonLakhs);
          const isHov = hoverIdx === idx;
          return (
            <g
              key={p.year}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <rect x={cx - plotW / 22} y={pad.top} width={plotW / 11} height={plotH} fill="transparent" />
              <circle
                cx={cx}
                cy={cy}
                r={isHov ? 5.5 : 3.2}
                fill={isHov ? '#FFF8E7' : '#D2F27D'}
                stroke="#120B38"
                strokeWidth="1.6"
              />
              {idx % 2 === 0 && (
                <text
                  x={cx}
                  y={height - 10}
                  textAnchor="middle"
                  fill="#FDE9B6"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  opacity="0.8"
                >
                  {p.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#FDE9B6] border-t border-[#F8CA48]/20 pt-3">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 font-semibold">
            <span className="w-3 h-1 rounded bg-[#F8CA48] inline-block" /> Energy Saving Only
          </span>
          <span className="flex items-center gap-1.5 font-semibold">
            <span className="w-3 h-1 rounded bg-[#D2F27D] inline-block" /> With CCTS Carbon Credits
          </span>
        </div>
        <span className="font-mono text-[#CBA7F5] tabular-nums">
          10-yr CO₂e: {points[points.length - 1].cumulativeCo2Tonnes.toLocaleString('en-IN')} t
        </span>
      </div>
    </div>
  );
}

export function ClusterSankeyDiagram({
  listings,
  contracts,
}: {
  listings: SymbiosisListing[];
  contracts: ExchangeContract[];
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const data = useMemo(() => buildClusterSankeyData(listings, contracts), [listings, contracts]);

  const width = 760;
  const height = 270;
  const colX = [16, 300, 584];
  const nodeW = 158;

  const paletteMap = ['#F8CA48', '#D2F27D', '#CBA7F5', '#F6B6A5', '#FCE17A'];

  const layoutNodes = useMemo(() => {
    const out = new Map<
      string,
      { x: number; y: number; h: number; label: string; value: number; color: string }
    >();
    ([0, 1, 2] as const).forEach((col) => {
      const colNodes = data.nodes.filter((n) => n.column === col);
      const totalVal = Math.max(1, colNodes.reduce((s, n) => s + n.value, 0));
      const gap = 12;
      const availH = height - 32 - gap * Math.max(0, colNodes.length - 1);
      let cursorY = 16;
      colNodes.forEach((n, idx) => {
        const h = Math.max(26, (n.value / totalVal) * availH);
        const accent = paletteMap[(idx + col) % paletteMap.length];
        out.set(n.id, {
          x: colX[col],
          y: cursorY,
          h,
          label: n.label,
          value: n.value,
          color: accent,
        });
        cursorY += h + gap;
      });
    });
    return out;
  }, [data.nodes]);

  return (
    <div className="rounded-2xl bg-[#120B38] border-2 border-[#CBA7F5]/45 p-5 mood-comic-card">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <h3 className="font-poster text-xl tracking-wide text-[#CBA7F5]">
            CLUSTER ENERGY &amp; WASTE FLOW SANKEY (tCO₂e/yr)
          </h3>
          <p className="text-xs text-[#FDE9B6]/80 mt-0.5">
            Hover any stream or technology hub to trace resource conversion into verified carbon cuts.
          </p>
        </div>
        <div className="text-xs font-mono font-bold text-[#D2F27D] tabular-nums">
          Total Routed: {data.totalCo2.toLocaleString('en-IN')} tCO₂e/yr
        </div>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[600px] h-auto"
          role="img"
          aria-label="Cluster energy and waste flow Sankey diagram"
        >
          {data.links.map((link) => {
            const src = layoutNodes.get(link.sourceId);
            const dst = layoutNodes.get(link.targetId);
            if (!src || !dst) return null;
            const x1 = src.x + nodeW;
            const y1 = src.y + src.h / 2;
            const x2 = dst.x;
            const y2 = dst.y + dst.h / 2;
            const cx = (x1 + x2) / 2;
            const isDim = hoveredId && hoveredId !== link.sourceId && hoveredId !== link.targetId;
            const strokeW = Math.max(2, Math.min(20, (link.value / Math.max(1, data.totalCo2)) * 42));
            return (
              <path
                key={link.id}
                d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke={src.color}
                strokeWidth={strokeW}
                strokeOpacity={isDim ? 0.12 : 0.52}
                className="transition-opacity duration-150"
              >
                <title>{`${link.label}: ${link.value.toLocaleString('en-IN')} tCO₂e/yr`}</title>
              </path>
            );
          })}

          {Array.from(layoutNodes.entries()).map(([id, n]) => {
            const isHov = hoveredId === id;
            return (
              <g
                key={id}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredId(id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                <rect
                  x={n.x}
                  y={n.y}
                  width={nodeW}
                  height={n.h}
                  rx={8}
                  fill="#27186A"
                  stroke={isHov ? '#FFF8E7' : n.color}
                  strokeWidth={isHov ? 2.4 : 1.5}
                />
                <rect x={n.x} y={n.y} width={5} height={n.h} rx={2} fill={n.color} />
                <text x={n.x + 12} y={n.y + n.h / 2 - 3} fill="#FFF8E7" fontSize="11" fontWeight="700">
                  {n.label.length > 20 ? `${n.label.slice(0, 19)}…` : n.label}
                </text>
                <text
                  x={n.x + 12}
                  y={n.y + n.h / 2 + 11}
                  fill="#FDE9B6"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {n.value.toLocaleString('en-IN')} t/yr
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
