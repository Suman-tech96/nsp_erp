import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";

export function ActivityCard({
  name,
  category,
  description,
  capacity,
  activeCount = 0,
  instructorName,
  status = "active",
}: {
  name: string;
  category: string;
  description?: string;
  capacity: number;
  activeCount?: number;
  instructorName?: string;
  status?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle>{name}</CardTitle>
            <CardDescription>{instructorName ? `Instructor: ${instructorName}` : "Instructor unassigned"}</CardDescription>
          </div>
          <div className="flex gap-1.5">
            <Badge>{category}</Badge>
            <StatusBadge status={status} />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {description && <p className="text-muted-foreground">{description}</p>}
        <p className="text-xs font-medium">
          Capacity: {activeCount} / {capacity} seats
        </p>
      </CardContent>
    </Card>
  );
}
