"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { uploadFileToCloudinary } from "@/lib/storage/client-upload";

interface SettingsData {
  institutionName: string;
  lowAttendanceThreshold: number;
  attendanceEditLockHours: number;
  enableFeesModule: boolean;
  enableManagementDashboard: boolean;
  enableSuperAdminDashboard: boolean;
  upiId: string;
  feeQrCodeUrl: string;
}

export default function AdminSettingsPage() {
  const [form, setForm] = useState<SettingsData>({
    institutionName: "",
    lowAttendanceThreshold: 75,
    attendanceEditLockHours: 24,
    enableFeesModule: true,
    enableManagementDashboard: true,
    enableSuperAdminDashboard: true,
    upiId: "",
    feeQrCodeUrl: "",
  });
  const [userRole, setUserRole] = useState<string>("");
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isSuperAdmin = userRole === "super_admin";

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/settings", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/v1/auth/me", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([res, me]) => {
        if (me?.success && me.data?.user?.role) {
          setUserRole(me.data.user.role);
        }
        if (res.success && res.data) {
          setForm({
            institutionName: res.data.institutionName ?? "",
            lowAttendanceThreshold: res.data.lowAttendanceThreshold ?? 75,
            attendanceEditLockHours: res.data.attendanceEditLockHours ?? 24,
            enableFeesModule: Boolean(res.data.enableFeesModule),
            enableManagementDashboard: Boolean(res.data.enableManagementDashboard),
            enableSuperAdminDashboard: Boolean(res.data.enableSuperAdminDashboard),
            upiId: res.data.upiId ?? "",
            feeQrCodeUrl: res.data.feeQrCodeUrl ?? "",
          });
        } else {
          setError(res.error?.message || "Failed to load settings.");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!isSuperAdmin) {
      setError("Only Super Admin can edit Institution and Fee Payment settings.");
      return;
    }
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      let nextQrUrl = form.feeQrCodeUrl;
      if (qrFile) {
        setUploadingQr(true);
        const uploaded = await uploadFileToCloudinary(qrFile, "documents");
        nextQrUrl = uploaded.url;
        setUploadingQr(false);
      }

      const payload = { ...form, feeQrCodeUrl: nextQrUrl };
      const res = await fetch("/api/v1/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Update failed (only Super Admin can edit).");
        return;
      }
      setForm(payload);
      setQrFile(null);
      setMessage("Institution & Fee Payment settings updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setUploadingQr(false);
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Institution &amp; Fee Settings</h1>
      <Card>
        <CardHeader>
          <CardTitle>Configuration</CardTitle>
          <CardDescription>
            {isSuperAdmin
              ? "Super Admin can edit institution rules, UPI ID, and Fee QR Scanner."
              : "View-only for Admin. Only Super Admin can edit UPI ID, QR Scanner, and institution settings."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading settings...</p>
          ) : (
            <form onSubmit={handleSave} className="max-w-lg space-y-5">
              {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
              {message && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-700">{message}</div>}

              <div>
                <label className="mb-1 block text-sm font-medium">Institution Name</label>
                <Input
                  disabled={!isSuperAdmin}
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
                    disabled={!isSuperAdmin}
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
                    disabled={!isSuperAdmin}
                    value={form.attendanceEditLockHours}
                    onChange={(e) => setForm({ ...form, attendanceEditLockHours: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="space-y-3 rounded-lg border border-border bg-slate-50/70 p-4">
                <div>
                  <h2 className="text-sm font-semibold">Fee Payment Settings (Super Admin Only)</h2>
                  <p className="text-xs text-muted-foreground">
                    Sent automatically with fee alerts so parents/students can pay and upload confirmation screenshots.
                  </p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">UPI ID</label>
                  <Input
                    disabled={!isSuperAdmin}
                    placeholder="e.g. nityasundaram@upi"
                    value={form.upiId}
                    onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">QR Scanner Image (PNG / JPG)</label>
                  {isSuperAdmin && (
                    <Input
                      type="file"
                      accept=".png,.jpg,.jpeg"
                      onChange={(e) => setQrFile(e.target.files?.[0] || null)}
                    />
                  )}
                  {form.feeQrCodeUrl ? (
                    <div className="mt-2 flex items-center gap-3">
                      <img
                        src={form.feeQrCodeUrl}
                        alt="Fee Payment QR Scanner"
                        className="h-28 w-28 rounded border bg-white object-contain p-1"
                      />
                      <a
                        href={form.feeQrCodeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        View Full QR →
                      </a>
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-muted-foreground">No QR scanner uploaded yet.</p>
                  )}
                </div>
              </div>

              {isSuperAdmin && (
                <Button type="submit" disabled={saving || uploadingQr}>
                  {uploadingQr ? "Uploading QR..." : saving ? "Saving..." : "Save Settings"}
                </Button>
              )}
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
