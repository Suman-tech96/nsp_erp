"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface SettingsData {
  institutionName: string;
  lowAttendanceThreshold: number;
  attendanceEditLockHours: number;
  enableFeesModule: boolean;
  enableManagementDashboard: boolean;
  enableSuperAdminDashboard: boolean;
}

export default function AdminSettingsPage() {
  const [form, setForm] = useState<SettingsData>({
    institutionName: "",
    lowAttendanceThreshold: 75,
    attendanceEditLockHours: 24,
    enableFeesModule: true,
    enableManagementDashboard: true,
    enableSuperAdminDashboard: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/settings")
      .then((r) => r.json())
      .then((res) => {
        if (res.success && res.data) {
          setForm({
            institutionName: res.data.institutionName ?? "",
            lowAttendanceThreshold: res.data.lowAttendanceThreshold ?? 75,
            attendanceEditLockHours: res.data.attendanceEditLockHours ?? 24,
            enableFeesModule: Boolean(res.data.enableFeesModule),
            enableManagementDashboard: Boolean(res.data.enableManagementDashboard),
            enableSuperAdminDashboard: Boolean(res.data.enableSuperAdminDashboard),
          });
        } else {
          setError(res.error?.message || "Failed to load settings.");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/v1/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Update failed (Admin has view-only settings; Super Admin can edit).");
        return;
      }
      setMessage("Institution settings updated.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Institution Settings</h1>
      <Card>
        <CardHeader>
          <CardTitle>Configuration</CardTitle>
          <CardDescription>
            Connected to <code>GET / PATCH /api/v1/settings</code>
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading settings...</p>
          ) : (
            <form onSubmit={handleSave} className="max-w-lg space-y-4">
              {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
              {message && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-700">{message}</div>}
              <div>
                <label className="mb-1 block text-sm font-medium">Institution Name</label>
                <Input
                  value={form.institutionName}
                  onChange={(e) => setForm({ ...form, institutionName: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium">Low Attendance Limit (%)</label>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={form.lowAttendanceThreshold}
                    onChange={(e) => setForm({ ...form, lowAttendanceThreshold: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Attendance Lock (Hours)</label>
                  <Input
                    type="number"
                    min={1}
                    max={168}
                    value={form.attendanceEditLockHours}
                    onChange={(e) => setForm({ ...form, attendanceEditLockHours: Number(e.target.value) })}
                  />
                </div>
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Settings"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
