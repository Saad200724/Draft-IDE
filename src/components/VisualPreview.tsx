import type { VisualOutputSpec } from '../types/draft';

const DEFAULT_BAR_COLORS = ['#0d99ff', '#38bdf8', '#2dd4bf', '#60a5fa', '#818cf8', '#a3a3a3'];

export function isVisualOutputSpec(val: unknown): val is VisualOutputSpec {
  if (!val || typeof val !== 'object') return false;
  const candidate = val as Record<string, unknown>;
  if (candidate.__visual === 'bar' && Array.isArray(candidate.bars)) return true;
  if (candidate.__visual === 'plot' && Array.isArray(candidate.points)) return true;
  if (
    candidate.__visual === 'table' &&
    Array.isArray(candidate.columns) &&
    Array.isArray(candidate.rows)
  ) {
    return true;
  }
  return false;
}

interface VisualPreviewProps {
  spec: VisualOutputSpec;
  expanded?: boolean;
}

export function VisualPreview({ spec, expanded = false }: VisualPreviewProps) {
  return (
    <div className="rounded-[4px] border border-[#2b2b2b] bg-[#141414] p-3 text-[#d4d4d4]">
      {(spec.title || spec.subtitle) && (
        <div className="mb-2.5 flex items-baseline justify-between gap-2">
          {spec.title && <div className="text-[11.5px] font-semibold text-[#e5e5e5]">{spec.title}</div>}
          {spec.subtitle && <div className="truncate text-[10.5px] text-[#858585]">{spec.subtitle}</div>}
        </div>
      )}

      {spec.metrics && spec.metrics.length > 0 && (
        <div className="mb-3 grid grid-cols-3 gap-1.5">
          {spec.metrics.map((metric, idx) => (
            <div
              key={`${metric.label}-${idx}`}
              className="rounded-[3px] border border-[#2b2b2b] bg-[#1a1a1a] px-2 py-1.5"
            >
              <div className="text-[9.5px] uppercase tracking-wider text-[#7a7a7a]">
                {metric.label}
              </div>
              <div className="truncate font-mono text-[12px] font-semibold tabular-nums text-[#e5e5e5]">
                {String(metric.value)}
              </div>
            </div>
          ))}
        </div>
      )}

      {spec.__visual === 'bar' && <BarChartView bars={spec.bars} expanded={expanded} />}
      {spec.__visual === 'plot' && (
        <PlotChartView
          points={spec.points}
          xLabel={spec.xLabel}
          yLabel={spec.yLabel}
          expanded={expanded}
        />
      )}
      {spec.__visual === 'table' && <TableView columns={spec.columns} rows={spec.rows} />}
    </div>
  );
}

function BarChartView({
  bars,
  expanded,
}: {
  bars: Array<{ label: string; value: number; color?: string }>;
  expanded: boolean;
}) {
  if (bars.length === 0) {
    return <p className="text-[11px] italic text-[#6e6e6e]">No bars to display.</p>;
  }
  const maxVal = Math.max(...bars.map((b) => Math.max(0, Number(b.value) || 0)), 1);
  const svgHeight = expanded ? 210 : 124;
  const barGap = 12;
  const totalWidth = 360;
  const slotWidth = totalWidth / bars.length;
  const barWidth = Math.max(18, Math.min(44, slotWidth - barGap));
  const chartBottom = svgHeight - 22;
  const chartTop = 18;
  const chartHeight = chartBottom - chartTop;

  return (
    <svg
      viewBox={`0 0 ${totalWidth} ${svgHeight}`}
      className="h-auto w-full overflow-visible"
      role="img"
      aria-label="Bar chart visualization"
    >
      <line x1={0} y1={chartBottom} x2={totalWidth} y2={chartBottom} stroke="#2b2b2b" strokeWidth="1" />
      <line x1={0} y1={chartTop} x2={totalWidth} y2={chartTop} stroke="#1f1f1f" strokeWidth="1" strokeDasharray="3 3" />
      {bars.map((bar, idx) => {
        const numericVal = Number(bar.value) || 0;
        const heightRatio = Math.max(0, numericVal) / maxVal;
        const h = Math.max(3, heightRatio * chartHeight);
        const x = idx * slotWidth + (slotWidth - barWidth) / 2;
        const y = chartBottom - h;
        const fill = bar.color || DEFAULT_BAR_COLORS[idx % DEFAULT_BAR_COLORS.length];

        return (
          <g key={`${bar.label}-${idx}`}>
            <rect x={x} y={y} width={barWidth} height={h} rx={2} fill={fill} opacity={0.9} />
            <text
              x={x + barWidth / 2}
              y={y - 5}
              textAnchor="middle"
              fill="#d4d4d4"
              fontSize="10"
              fontFamily="ui-monospace, Consolas, monospace"
            >
              {numericVal}
            </text>
            <text
              x={x + barWidth / 2}
              y={svgHeight - 6}
              textAnchor="middle"
              fill="#858585"
              fontSize="9.5"
            >
              {bar.label.length > 10 ? `${bar.label.slice(0, 9)}…` : bar.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function PlotChartView({
  points,
  xLabel,
  yLabel,
  expanded,
}: {
  points: Array<{ x: number; y: number }>;
  xLabel?: string;
  yLabel?: string;
  expanded: boolean;
}) {
  if (points.length === 0) {
    return <p className="text-[11px] italic text-[#6e6e6e]">No points to plot.</p>;
  }
  const width = 360;
  const height = expanded ? 220 : 138;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;

  const xs = points.map((p) => Number(p.x) || 0);
  const ys = points.map((p) => Number(p.y) || 0);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(0, ...ys);
  const maxY = Math.max(...ys, minY + 1);
  const rangeX = Math.max(maxX - minX, 1);
  const rangeY = Math.max(maxY - minY, 1);

  const mapX = (x: number) => padLeft + ((x - minX) / rangeX) * (width - padLeft - padRight);
  const mapY = (y: number) => height - padBottom - ((y - minY) / rangeY) * (height - padTop - padBottom);

  const polyline = points.map((p) => `${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`).join(' ');
  const area = `${mapX(points[0].x).toFixed(1)},${mapY(minY).toFixed(1)} ${polyline} ${mapX(points[points.length - 1].x).toFixed(1)},${mapY(minY).toFixed(1)}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label="Line plot visualization"
    >
      <defs>
        <linearGradient id="draftPlotFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0d99ff" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0d99ff" stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <line x1={padLeft} y1={padTop} x2={padLeft} y2={height - padBottom} stroke="#2b2b2b" strokeWidth="1" />
      <line x1={padLeft} y1={height - padBottom} x2={width - padRight} y2={height - padBottom} stroke="#2b2b2b" strokeWidth="1" />

      <polygon points={area} fill="url(#draftPlotFill)" />
      <polyline points={polyline} fill="none" stroke="#0d99ff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      <text x={padLeft - 4} y={padTop + 6} textAnchor="end" fill="#7a7a7a" fontSize="9" fontFamily="ui-monospace, Consolas, monospace">
        {maxY.toFixed(1)}
      </text>
      <text x={padLeft - 4} y={height - padBottom} textAnchor="end" fill="#7a7a7a" fontSize="9" fontFamily="ui-monospace, Consolas, monospace">
        {minY.toFixed(1)}
      </text>
      <text x={padLeft} y={height - 8} textAnchor="start" fill="#7a7a7a" fontSize="9" fontFamily="ui-monospace, Consolas, monospace">
        {minX.toFixed(1)}
      </text>
      <text x={width - padRight} y={height - 8} textAnchor="end" fill="#7a7a7a" fontSize="9" fontFamily="ui-monospace, Consolas, monospace">
        {maxX.toFixed(1)}
      </text>
      {xLabel && (
        <text x={(padLeft + width - padRight) / 2} y={height - 6} textAnchor="middle" fill="#858585" fontSize="9.5">
          {xLabel}
        </text>
      )}
      {yLabel && (
        <text x={padLeft + 6} y={padTop + 6} textAnchor="start" fill="#858585" fontSize="9">
          {yLabel}
        </text>
      )}
    </svg>
  );
}

function TableView({
  columns,
  rows,
}: {
  columns: string[];
  rows: Array<Array<string | number | boolean>>;
}) {
  return (
    <div className="ide-scroll max-h-48 overflow-auto rounded-[3px] border border-[#2b2b2b]">
      <table className="w-full border-collapse text-left text-[11px]">
        <thead className="sticky top-0 bg-[#1e1e1e] text-[#a0a0a0]">
          <tr>
            {columns.map((col, idx) => (
              <th key={`${col}-${idx}`} className="border-b border-[#2b2b2b] px-2.5 py-1.5 font-medium">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#252526]">
          {rows.map((row, rIdx) => (
            <tr key={rIdx} className="hover:bg-[#1e1e1e]">
              {row.map((cell, cIdx) => {
                const isBool = typeof cell === 'boolean';
                return (
                  <td key={cIdx} className="px-2.5 py-1.5 font-mono tabular-nums text-[#d4d4d4]">
                    {isBool ? (
                      <span
                        className={`inline-flex rounded-[2px] px-1.5 py-0.5 text-[9.5px] font-semibold ${
                          cell
                            ? 'bg-[#1a3322] text-[#73c991]'
                            : 'bg-[#361c1c] text-[#f48771]'
                        }`}
                      >
                        {cell ? 'PASS' : 'FAIL'}
                      </span>
                    ) : (
                      String(cell)
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
