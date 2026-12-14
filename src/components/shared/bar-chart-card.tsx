"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface BarDatum {
  label: string;
  value: number;
  color: string;
}

export function BarChartCard({
  title,
  description,
  bars,
}: {
  title: string;
  description?: string;
  bars: BarDatum[];
}) {
  const maxVal = Math.max(1, ...bars.map((b) => b.value));
  const chartHeight = 150;
  const barWidth = 34;
  const gap = 22;
  const padX = 20;
  const totalWidth = Math.max(260, padX * 2 + bars.length * barWidth + Math.max(0, bars.length - 1) * gap);

  return (
    <Card className="print:break-inside-avoid">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        {bars.length === 0 ? (
          <p className="text-xs text-muted-foreground">No data available yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 ${totalWidth} ${chartHeight + 48}`}
              className="w-full min-w-[260px]"
              role="img"
              aria-label={title}
            >
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = 18 + (1 - t) * (chartHeight - 18);
                return (
                  <line
                    key={t}
                    x1={padX - 6}
                    x2={totalWidth - padX + 6}
                    y1={y}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray={t === 0 ? undefined : "3 3"}
                  />
                );
              })}

              {bars.map((b, idx) => {
                const x = padX + idx * (barWidth + gap);
                const h = Math.max(b.value > 0 ? 4 : 0, (b.value / maxVal) * (chartHeight - 24));
                const y = chartHeight - h;
                return (
                  <g key={b.label}>
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={h}
                      rx={4}
                      fill={b.color}
                    />
                    <text
                      x={x + barWidth / 2}
                      y={Math.max(12, y - 5)}
                      textAnchor="middle"
                      className="fill-slate-700 text-[11px] font-semibold"
                    >
                      {b.value}
                    </text>
                    <text
                      x={x + barWidth / 2}
                      y={chartHeight + 16}
                      textAnchor="middle"
                      className="fill-slate-600 text-[10px]"
                    >
                      {b.label.length > 10 ? `${b.label.slice(0, 9)}…` : b.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
