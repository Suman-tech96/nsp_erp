import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function StudentSupportPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Support &amp; Helpdesk</h1>
      <Card>
        <CardHeader>
          <CardTitle>Institution Helpdesk</CardTitle>
          <CardDescription>For admission, schedule, or account corrections</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>Contact your institution Administrator or ask your parent to submit a structured query from the Parent Portal.</p>
          <p>DPDP Data Correction &amp; Consent requests are handled by the Institution Admin.</p>
        </CardContent>
      </Card>
    </div>
  );
}
