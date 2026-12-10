import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

export interface TimetableSlot {
  _id: string;
  daysOfWeek: string[];
  startTime: string;
  endTime: string;
  place: string;
  status: string;
  subjectId?: { name: string; code?: string };
  staffId?: { name: string };
  batchId?: { name: string };
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function TimetableGrid({ slots }: { slots: TimetableSlot[] }) {
  if (slots.length === 0) {
    return <EmptyState title="No timetable slots scheduled yet" />;
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {DAYS.map((day) => {
        const daySlots = slots
          .filter((s) => s.daysOfWeek.includes(day))
          .sort((a, b) => a.startTime.localeCompare(b.startTime));

        return (
          <Card key={day}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">{day}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {daySlots.length === 0 ? (
                <p className="text-xs text-muted-foreground">No classes</p>
              ) : (
                daySlots.map((slot) => (
                  <div
                    key={`${day}-${slot._id}`}
                    className="rounded border border-border p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        {slot.subjectId?.name || "Class"}
                      </span>
                      <StatusBadge status={slot.status} />
                    </div>
                    <p className="text-muted-foreground">
                      {slot.startTime} – {slot.endTime} • {slot.place}
                    </p>
                    {slot.staffId?.name && (
                      <p className="text-muted-foreground">Teacher: {slot.staffId.name}</p>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
