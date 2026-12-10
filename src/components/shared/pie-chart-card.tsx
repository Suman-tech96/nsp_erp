import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface PieSlice {
  label: string;
  value: number;
  color: string;
}

export function PieChartCard({
  title,
  description,
  slices,
}: {
  title: string;
  description?: string;
  slices: PieSlice[];
}) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-6 sm:flex-row">
        <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
          <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90">
            {total === 0 ? (
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="transparent"
                stroke="#e2e8f0"
                strokeWidth="22"
              />
            ) : (
              slices.map((slice) => {
                if (slice.value <= 0) return null;
                const percent = slice.value / total;
                const strokeDasharray = `${percent * circumference} ${circumference}`;
                const strokeDashoffset = -cumulativePercent * circumference;
                cumulativePercent += percent;
                return (
                  <circle
                    key={slice.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="transparent"
                    stroke={slice.color}
                    strokeWidth="22"
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                  />
                );
              })
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-bold leading-none">{total}</span>
            <span className="mt-0.5 text-[10px] uppercase text-muted-foreground">Total</span>
          </div>
        </div>

        <div className="w-full space-y-2 text-sm">
          {slices.map((s) => {
            const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
            return (
              <div key={s.label} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="text-muted-foreground">{s.label}</span>
                </div>
                <span className="font-medium tabular-nums">
                  {s.value} <span className="text-xs text-muted-foreground">({pct}%)</span>
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
