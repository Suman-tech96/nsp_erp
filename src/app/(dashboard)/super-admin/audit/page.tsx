"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

interface AuditEntry {
  _id: string;
  actorRole?: string;
  action: string;
  area: string;
  status: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/audit-logs?limit=25")
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setLogs(res.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Audit Logs</h1>
      <Card>
        <CardHeader>
          <CardTitle>Recent Security & System Actions</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading audit logs...</p>
          ) : logs.length === 0 ? (
            <EmptyState title="No audit entries yet" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4">Time</th>
                    <th className="py-2 pr-4">Role</th>
                    <th className="py-2 pr-4">Area</th>
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {logs.map((log) => (
                    <tr key={log._id}>
                      <td className="py-2 pr-4 whitespace-nowrap text-xs text-muted-foreground">
                        {new Date(log.createdAt).toLocaleString("en-GB")}
                      </td>
                      <td className="py-2 pr-4">{log.actorRole || "anonymous"}</td>
                      <td className="py-2 pr-4">{log.area}</td>
                      <td className="py-2 pr-4 font-mono text-xs">{log.action}</td>
                      <td className="py-2 pr-4">
                        <StatusBadge status={log.status} />
                      </td>
                      <td className="py-2 font-mono text-xs text-muted-foreground">
                        {log.details ? JSON.stringify(log.details) : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
