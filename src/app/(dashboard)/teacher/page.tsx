import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function TeacherHomePage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Teacher / Instructor Today</h1>
      <Card>
        <CardHeader>
          <CardTitle>Assigned Groups</CardTitle>
          <CardDescription>Activity sessions and academic classes assigned to you</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Assigned groups, attendance (<span className="font-medium">Phase 5</span>), and marks (<span className="font-medium">Phase 6</span>) will appear here.
        </CardContent>
      </Card>
    </div>
  );
}
