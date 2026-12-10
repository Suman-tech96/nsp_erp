import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SuperAdminBackupsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Backups &amp; Restore</h1>
      <Card>
        <CardHeader>
          <CardTitle>Recovery Targets (NFR-006)</CardTitle>
          <CardDescription>Daily automated MongoDB snapshots, 30-day retention, &lt;4h restore SLA</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>• Recommended command: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">mongodump --uri=&quot;$MONGODB_URI&quot; --archive=backup.gz --gzip</code></p>
          <p>• Quarterly restore drill: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">mongorestore --archive=backup.gz --gzip</code></p>
        </CardContent>
      </Card>
    </div>
  );
}
