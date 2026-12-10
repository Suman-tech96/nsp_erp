import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function ModulePlaceholder({
  title,
  description,
  phase,
  endpoint,
}: {
  title: string;
  description: string;
  phase: string;
  endpoint: string;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <Badge variant="outline">{phase}</Badge>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Backend endpoint: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">{endpoint}</code>
          </p>
          <p>
            This route is wired in the navigation shell and ready for its full module implementation in <span className="font-medium text-foreground">{phase}</span>.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
