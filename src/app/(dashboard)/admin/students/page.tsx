"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { invalidateApiCache, useCachedFetch } from "@/hooks/use-cached-fetch";
import { useDebouncedValue } from "@/hooks/use-debounce";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";

interface StudentRecord {
  _id: string;
  studentIdCode?: string;
  name: string;
  email: string;
  mobile?: string;
  address: string;
  birthDate: string;
  parentName?: string;
  parentEmail?: string;
  parentMobile?: string;
  parentAddress?: string;
  parentRelation?: "father" | "mother" | "guardian";
  parentOccupation?: string;
  admissionDetails?: string;
  preferredTypes: Array<"normal" | "course">;
  studentTypes: Array<"normal" | "course">;
  admissionStatus: string;
  accountStatus: string;
  isMinor: boolean;
  guardianConsent?: { consented: boolean; version?: string };
}

export default function AdminStudentsPage() {
  const [tab, setTab] = useState<"all" | "normal" | "course" | "pending">("all");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const studentsUrl = useMemo(() => {
    const qs = new URLSearchParams();
    if (debouncedSearch.trim()) qs.set("search", debouncedSearch.trim());
    if (tab === "normal" || tab === "course") qs.set("type", tab);
    if (tab === "pending") qs.set("status", "pending");
    const q = qs.toString();
    return q ? `/api/v1/students?${q}` : "/api/v1/students";
  }, [debouncedSearch, tab]);
  const { data: students = [], loading, reload } = useCachedFetch<StudentRecord[]>(studentsUrl);
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedStudents,
  } = usePagination(students, 10);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add Student Form (includes Parent details & address)
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [address, setAddress] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [parentName, setParentName] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [parentMobile, setParentMobile] = useState("");
  const [parentAddress, setParentAddress] = useState("");
  const [sameAddress, setSameAddress] = useState(true);
  const [parentRelation, setParentRelation] = useState<"father" | "mother" | "guardian">("father");
  const [parentOccupation, setParentOccupation] = useState("");
  const [preferredTypes, setPreferredTypes] = useState<Array<"normal" | "course">>(["normal"]);
  const [admissionDetails, setAdmissionDetails] = useState("");
  const [guardianConsented, setGuardianConsented] = useState(true);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  // View / Edit modal state
  const [viewing, setViewing] = useState<StudentRecord | null>(null);
  const [editing, setEditing] = useState<StudentRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editMobile, setEditMobile] = useState("");
  const [editBirthDate, setEditBirthDate] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editParentName, setEditParentName] = useState("");
  const [editParentEmail, setEditParentEmail] = useState("");
  const [editParentMobile, setEditParentMobile] = useState("");
  const [editParentAddress, setEditParentAddress] = useState("");
  const [editSameAddress, setEditSameAddress] = useState(false);
  const [editParentRelation, setEditParentRelation] = useState<"father" | "mother" | "guardian">("father");
  const [editParentOccupation, setEditParentOccupation] = useState("");
  const [editTypes, setEditTypes] = useState<Array<"normal" | "course">>(["normal"]);
  const [editAdmissionDetails, setEditAdmissionDetails] = useState("");
  const [editConsent, setEditConsent] = useState(false);

  // Bulk Import
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importReport, setImportReport] = useState<{
    total: number;
    imported: number;
    skipped: number;
    errors: Array<{ row: number; field: string; message: string }>;
  } | null>(null);

  // Approval state
  const [approving, setApproving] = useState<StudentRecord | null>(null);
  const [assignNormal, setAssignNormal] = useState(true);
  const [assignCourse, setAssignCourse] = useState(false);
  const [initialPassword, setInitialPassword] = useState("");
  const [approvingBusy, setApprovingBusy] = useState(false);

  const loadStudents = useCallback(async () => {
    invalidateApiCache("/api/v1/students");
    invalidateApiCache("/api/v1/parents");
    await reload();
  }, [reload]);

  function togglePreferredType(t: "normal" | "course") {
    setPreferredTypes((prev) =>
      prev.includes(t) ? (prev.length > 1 ? prev.filter((x) => x !== t) : prev) : [...prev, t]
    );
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSendingOtp(true);
    try {
      const res = await fetch("/api/v1/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, purpose: "register" }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Failed to send verification OTP.");
        return;
      }
      setOtpSent(true);
      setResendCooldown(60);
      setNotice(`A 6-digit verification OTP has been sent to ${email}. Please check the inbox and enter it below.`);
    } finally {
      setSendingOtp(false);
    }
  }

  async function handleCreateStudent(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/v1/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        mobile,
        address,
        birthDate,
        parentName,
        parentEmail,
        parentMobile,
        parentAddress: sameAddress ? address : parentAddress,
        parentRelation,
        parentOccupation,
        preferredTypes,
        admissionDetails,
        admissionStatus: "pending",
        otpCode,
        guardianConsent: guardianConsented
          ? {
              consented: true,
              version: "v1.0",
              method: "signed_form",
              guardianName: parentName || "Parent/Guardian",
              guardianEmail: parentEmail || "",
            }
          : undefined,
      }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Failed to add student.");
      return;
    }
    setShowAdd(false);
    setName("");
    setEmail("");
    setMobile("");
    setAddress("");
    setBirthDate("");
    setParentName("");
    setParentEmail("");
    setParentMobile("");
    setParentAddress("");
    setParentOccupation("");
    setAdmissionDetails("");
    setOtpSent(false);
    setOtpCode("");
    setNotice("Email verified and student added as Pending approval.");
    await loadStudents();
  }

  function toggleEditType(t: "normal" | "course") {
    setEditTypes((prev) =>
      prev.includes(t) ? (prev.length > 1 ? prev.filter((x) => x !== t) : prev) : [...prev, t]
    );
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError(null);
    const res = await fetch(`/api/v1/students/${editing._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editName,
        email: editEmail,
        mobile: editMobile,
        birthDate: editBirthDate || undefined,
        address: editAddress,
        parentName: editParentName,
        parentEmail: editParentEmail,
        parentMobile: editParentMobile,
        parentAddress: editSameAddress ? editAddress : editParentAddress,
        parentRelation: editParentRelation,
        parentOccupation: editParentOccupation,
        studentTypes: editTypes,
        admissionDetails: editAdmissionDetails,
        guardianConsentConsented: editConsent,
      }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Update failed.");
      return;
    }
    setEditing(null);
    setNotice("Student updated.");
    await loadStudents();
  }

  async function handleApprove(decision: "approve" | "reject") {
    if (!approving || approvingBusy) return;
    setError(null);
    setNotice(null);
    const types: Array<"normal" | "course"> = [];
    if (assignNormal) types.push("normal");
    if (assignCourse) types.push("course");

    if (decision === "approve" && types.length === 0) {
      setError("Please select at least one student type (Normal or Course).");
      return;
    }
    if (decision === "approve" && initialPassword && initialPassword.length < 8) {
      setError("Initial password must be at least 8 characters.");
      return;
    }

    setApprovingBusy(true);
    try {
      const res = await fetch(`/api/v1/students/${approving._id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          studentTypes: types,
          ...(initialPassword ? { initialPassword } : {}),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Approval action failed.");
        return;
      }
      setApproving(null);
      setInitialPassword("");
      setNotice(
        decision === "approve"
          ? `Approved! Student ID: ${data.data.studentIdCode}`
          : "Application rejected."
      );
      await loadStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval request failed.");
    } finally {
      setApprovingBusy(false);
    }
  }

  async function handleActivate(student: StudentRecord) {
    setError(null);
    const res = await fetch(`/api/v1/students/${student._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountStatus: "active" }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Activation failed.");
      return;
    }
    setNotice(`${student.name} activated.`);
    await loadStudents();
  }

  async function handleDeactivate(student: StudentRecord) {
    const reason = window.prompt(`Reason for deactivating ${student.name}:`);
    if (!reason) return;
    setError(null);
    const res = await fetch(`/api/v1/students/${student._id}/deactivate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reason,
        date: new Date().toISOString().slice(0, 10),
        confirmOpenItems: true,
      }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Deactivation failed.");
      return;
    }
    setNotice(`${student.name} deactivated. Login blocked; history preserved.`);
    await loadStudents();
  }

  async function handleDelete(student: StudentRecord) {
    if (!window.confirm(`Delete / archive record for ${student.name}?`)) return;
    const res = await fetch(`/api/v1/students/${student._id}`, { method: "DELETE" });
    const data = await res.json();
    if (data.success) {
      setNotice("Student record updated/removed.");
      await loadStudents();
    }
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    if (!importFile) return;
    setError(null);
    const fd = new FormData();
    fd.append("file", importFile);
    const res = await fetch("/api/v1/students/import", { method: "POST", body: fd });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Import failed.");
      return;
    }
    setImportReport(data.data);
    await loadStudents();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Students &amp; Admissions</h1>
        <Button onClick={() => setShowAdd((v) => !v)}>
          {showAdd ? "Close Form" : "+ Register Student"}
        </Button>
      </div>

      {error && <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      {showAdd && (
        <Card>
          <CardHeader>
            <CardTitle>Student Admission Registration</CardTitle>
            <CardDescription>Complete student &amp; parent details to create a pending admission record.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={otpSent ? handleCreateStudent : handleSendOtp} className="space-y-4">
              <div className="space-y-2">
                <p className="text-sm font-semibold">Student Details</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input placeholder="Full Name *" value={name} onChange={(e) => setName(e.target.value)} required />
                  <Input type="email" placeholder="Student Email *" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={otpSent} />
                  <Input type="tel" placeholder="Student Mobile (optional)" value={mobile} onChange={(e) => setMobile(e.target.value)} />
                  <Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required title="Birth Date" />
                </div>
                <Input placeholder="Student Residential Address *" value={address} onChange={(e) => setAddress(e.target.value)} required />
              </div>

              <div className="space-y-2 rounded-md border border-border p-3">
                <p className="text-sm font-semibold">Parent / Guardian Details</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input placeholder="Parent / Guardian Name *" value={parentName} onChange={(e) => setParentName(e.target.value)} required />
                  <Input type="email" placeholder="Parent Email *" value={parentEmail} onChange={(e) => setParentEmail(e.target.value)} required />
                  <Input type="tel" placeholder="Parent Mobile *" value={parentMobile} onChange={(e) => setParentMobile(e.target.value)} required />
                  <select
                    value={parentRelation}
                    onChange={(e) => setParentRelation(e.target.value as "father" | "mother" | "guardian")}
                    className="h-10 rounded-md border border-border bg-white px-3 text-sm"
                  >
                    <option value="father">Father</option>
                    <option value="mother">Mother</option>
                    <option value="guardian">Guardian</option>
                  </select>
                  <Input placeholder="Occupation (optional)" value={parentOccupation} onChange={(e) => setParentOccupation(e.target.value)} />
                </div>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" checked={sameAddress} onChange={(e) => setSameAddress(e.target.checked)} />
                  Parent address is same as student address
                </label>
                {!sameAddress && (
                  <Input
                    placeholder="Parent Residential Address *"
                    value={parentAddress}
                    onChange={(e) => setParentAddress(e.target.value)}
                    required
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-sm font-medium">Preferred Programme Type</p>
                <div className="flex gap-4 text-sm">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={preferredTypes.includes("normal")} onChange={() => togglePreferredType("normal")} />
                    Normal (Activities &amp; Skills)
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={preferredTypes.includes("course")} onChange={() => togglePreferredType("course")} />
                    Course (Academic)
                  </label>
                </div>
              </div>

              <Input
                placeholder="Activity / Course Preferences (e.g., Yoga, Class 10 Science)"
                value={admissionDetails}
                onChange={(e) => setAdmissionDetails(e.target.value)}
              />

              <label className="flex items-start gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={guardianConsented}
                  onChange={(e) => setGuardianConsented(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  (DPDP Consent for under-18 applicants) Parental/guardian consent (v1.0) recorded for storing and processing student educational records.
                </span>
              </label>

              {otpSent && (
                <div className="space-y-2 rounded-md border border-primary/40 bg-primary/5 p-3">
                  <p className="text-sm font-medium">Email Verification OTP *</p>
                  <div className="flex flex-wrap gap-2">
                    <Input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="Enter 6-digit Email OTP"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      required
                      className="max-w-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={sendingOtp || resendCooldown > 0}
                      onClick={(e) => handleSendOtp(e as unknown as React.FormEvent)}
                    >
                      {resendCooldown > 0 ? `Resend (${resendCooldown}s)` : "Resend OTP"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpCode("");
                        setResendCooldown(0);
                      }}
                    >
                      Change Email
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <Button type="submit" disabled={sendingOtp}>
                  {sendingOtp
                    ? "Sending OTP..."
                    : otpSent
                    ? "Verify OTP & Create Pending Student"
                    : "Send Email OTP"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* View Full Details Panel */}
      {viewing && (
        <Card className="border-primary">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Student Details: {viewing.name}</CardTitle>
              <Button size="sm" variant="ghost" onClick={() => setViewing(null)}>Close</Button>
            </div>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
            <p><span className="font-medium">Student ID:</span> {viewing.studentIdCode || "Pending"}</p>
            <p><span className="font-medium">Email:</span> {viewing.email}</p>
            <p><span className="font-medium">Birth Date:</span> {new Date(viewing.birthDate).toLocaleDateString()} ({viewing.isMinor ? "Minor" : "Adult"})</p>
            <p><span className="font-medium">Student Address:</span> {viewing.address}</p>
            <p><span className="font-medium">Parent Name:</span> {viewing.parentName || "-"}</p>
            <p><span className="font-medium">Parent Email:</span> {viewing.parentEmail || "-"}</p>
            <p><span className="font-medium">Parent Mobile:</span> {viewing.parentMobile || "-"}</p>
            <p><span className="font-medium">Parent Address:</span> {viewing.parentAddress || "-"}</p>
            <p><span className="font-medium">Guardian Consent:</span> {viewing.guardianConsent?.consented ? `Yes (${viewing.guardianConsent.version})` : "No"}</p>
          </CardContent>
        </Card>
      )}

      {/* Edit Panel (matches full registration form) */}
      {editing && (
        <Card className="border-primary">
          <CardHeader>
            <CardTitle>Edit Student: {editing.name}</CardTitle>
            <CardDescription>Update student, parent, programme type, and consent details.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="space-y-2">
                <p className="text-sm font-semibold">Student Details</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Full Name *" required />
                  <Input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="Student Email *" required />
                  <Input type="tel" value={editMobile} onChange={(e) => setEditMobile(e.target.value)} placeholder="Student Mobile (optional)" />
                  <Input type="date" value={editBirthDate} onChange={(e) => setEditBirthDate(e.target.value)} title="Birth Date" />
                </div>
                <Input value={editAddress} onChange={(e) => setEditAddress(e.target.value)} placeholder="Student Residential Address *" required />
              </div>

              <div className="space-y-2 rounded-md border border-border p-3">
                <p className="text-sm font-semibold">Parent / Guardian Details</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input value={editParentName} onChange={(e) => setEditParentName(e.target.value)} placeholder="Parent / Guardian Name" />
                  <Input type="email" value={editParentEmail} onChange={(e) => setEditParentEmail(e.target.value)} placeholder="Parent Email" />
                  <Input type="tel" value={editParentMobile} onChange={(e) => setEditParentMobile(e.target.value)} placeholder="Parent Mobile" />
                  <select
                    value={editParentRelation}
                    onChange={(e) => setEditParentRelation(e.target.value as "father" | "mother" | "guardian")}
                    className="h-10 rounded-md border border-border bg-white px-3 text-sm"
                  >
                    <option value="father">Father</option>
                    <option value="mother">Mother</option>
                    <option value="guardian">Guardian</option>
                  </select>
                  <Input value={editParentOccupation} onChange={(e) => setEditParentOccupation(e.target.value)} placeholder="Occupation (optional)" />
                </div>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" checked={editSameAddress} onChange={(e) => setEditSameAddress(e.target.checked)} />
                  Parent address is same as student address
                </label>
                {!editSameAddress && (
                  <Input
                    value={editParentAddress}
                    onChange={(e) => setEditParentAddress(e.target.value)}
                    placeholder="Parent Residential Address"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-sm font-medium">Programme Type</p>
                <div className="flex gap-4 text-sm">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={editTypes.includes("normal")} onChange={() => toggleEditType("normal")} />
                    Normal (Activities &amp; Skills)
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={editTypes.includes("course")} onChange={() => toggleEditType("course")} />
                    Course (Academic)
                  </label>
                </div>
              </div>

              <Input
                value={editAdmissionDetails}
                onChange={(e) => setEditAdmissionDetails(e.target.value)}
                placeholder="Activity / Course Preferences (e.g., Yoga, Class 10 Science)"
              />

              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={editConsent} onChange={(e) => setEditConsent(e.target.checked)} />
                (DPDP Consent) Parental/guardian consent recorded
              </label>

              <div className="flex gap-2">
                <Button type="submit">Save Changes</Button>
                <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Bulk CSV / Excel Import */}
      <Card>
        <CardHeader>
          <CardTitle>Bulk Import (CSV / Excel)</CardTitle>
          <CardDescription>
            Columns: <code>name, email, address, birthDate, type, mobile, parentName, parentEmail</code>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleImport} className="flex flex-wrap items-center gap-3">
            <input type="file" accept=".csv,.xlsx,.xls" onChange={(e) => setImportFile(e.target.files?.[0] ?? null)} className="text-sm" />
            <Button type="submit" variant="outline" disabled={!importFile}>Upload &amp; Import</Button>
          </form>
          {importReport && (
            <div className="mt-3 rounded border border-border bg-muted/40 p-3 text-xs space-y-1">
              <p className="font-medium">
                Total: {importReport.total} | Imported: {importReport.imported} | Skipped: {importReport.skipped}
              </p>
              {importReport.errors.map((err, idx) => (
                <p key={idx} className="text-red-600">Row {err.row} ({err.field}): {err.message}</p>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Approval Panel */}
      {approving && (
        <Card className="border-primary">
          <CardHeader>
            <CardTitle>Approve / Reject: {approving.name}</CardTitle>
            <CardDescription>
              Minor: {approving.isMinor ? "Yes" : "No"} | Guardian Consent:{" "}
              {approving.guardianConsent?.consented ? "Recorded" : "Missing"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {error && <div className="rounded bg-red-50 p-2.5 text-sm text-red-700">{error}</div>}
            <div className="flex gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={assignNormal} onChange={(e) => setAssignNormal(e.target.checked)} />
                Assign Normal (Activities)
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={assignCourse} onChange={(e) => setAssignCourse(e.target.checked)} />
                Assign Course (Academics)
              </label>
            </div>
            <div className="max-w-xs">
              <PasswordInput
                minLength={8}
                placeholder="Set Login Password (min 8, optional)"
                value={initialPassword}
                onChange={(e) => setInitialPassword(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button type="button" disabled={approvingBusy} onClick={() => handleApprove("approve")}>
                {approvingBusy ? "Processing..." : "Approve & Generate ID"}
              </Button>
              <Button type="button" variant="destructive" disabled={approvingBusy} onClick={() => handleApprove("reject")}>
                {approvingBusy ? "Processing..." : "Reject"}
              </Button>
              <Button type="button" variant="ghost" disabled={approvingBusy} onClick={() => { setApproving(null); setError(null); }}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabs & Search */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
              {(["all", "normal", "course", "pending"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-md px-3 py-1 text-xs font-medium capitalize ${
                    tab === t ? "bg-white shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  {t === "pending" ? "Pending Approvals" : t}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input placeholder="Search name, email, ID..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-56" />
              <Button variant="outline" onClick={loadStudents}>Search</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading students...</p>
          ) : students.length === 0 ? (
            <EmptyState title="No students found" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="py-2.5 pr-4 whitespace-nowrap">ID</th>
                    <th className="py-2.5 pr-4 whitespace-nowrap">Name</th>
                    <th className="py-2.5 pr-4 whitespace-nowrap">Email</th>
                    <th className="py-2.5 pr-4 whitespace-nowrap">Types</th>
                    <th className="py-2.5 pr-4 whitespace-nowrap">Admission</th>
                    <th className="py-2.5 pr-4 whitespace-nowrap">Account</th>
                    <th className="py-2.5 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {pagedStudents.map((s) => (
                    <tr key={s._id} className="align-middle">
                      <td className="py-2.5 pr-4 font-mono text-xs whitespace-nowrap">{s.studentIdCode || "-"}</td>
                      <td className="py-2.5 pr-4 font-medium whitespace-nowrap">
                        <span className="mr-1.5">{s.name}</span>
                        {s.isMinor && <Badge variant="outline">Minor</Badge>}
                      </td>
                      <td className="py-2.5 pr-4 text-xs whitespace-nowrap">{s.email}</td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <div className="flex gap-1">
                          {(s.studentTypes.length ? s.studentTypes : s.preferredTypes).map((t) => (
                            <Badge key={t} variant="default" className="capitalize">{t}</Badge>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap"><StatusBadge status={s.admissionStatus} /></td>
                      <td className="py-2.5 pr-4 whitespace-nowrap"><StatusBadge status={s.accountStatus} /></td>
                      <td className="py-2.5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => setViewing(s)}>View</Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditing(s);
                              setEditName(s.name);
                              setEditEmail(s.email);
                              setEditMobile(s.mobile || "");
                              setEditBirthDate(s.birthDate ? s.birthDate.slice(0, 10) : "");
                              setEditAddress(s.address);
                              setEditParentName(s.parentName || "");
                              setEditParentEmail(s.parentEmail || "");
                              setEditParentMobile(s.parentMobile || "");
                              setEditParentAddress(s.parentAddress || "");
                              setEditSameAddress(!s.parentAddress || s.parentAddress === s.address);
                              setEditParentRelation(s.parentRelation || "father");
                              setEditParentOccupation(s.parentOccupation || "");
                              setEditTypes(
                                s.studentTypes.length
                                  ? s.studentTypes
                                  : s.preferredTypes.length
                                  ? s.preferredTypes
                                  : ["normal"]
                              );
                              setEditAdmissionDetails(s.admissionDetails || "");
                              setEditConsent(Boolean(s.guardianConsent?.consented));
                            }}
                          >
                            Edit
                          </Button>
                          {s.admissionStatus === "pending" && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setApproving(s);
                                setAssignNormal(s.preferredTypes.includes("normal"));
                                setAssignCourse(s.preferredTypes.includes("course"));
                              }}
                            >
                              Review
                            </Button>
                          )}
                          {s.admissionStatus === "approved" && (
                            s.accountStatus === "active" ? (
                              <Button size="sm" variant="outline" onClick={() => handleDeactivate(s)}>
                                Deactivate
                              </Button>
                            ) : (
                              <Button size="sm" variant="outline" onClick={() => handleActivate(s)}>
                                Activate
                              </Button>
                            )
                          )}
                          <Button size="sm" variant="destructive" onClick={() => handleDelete(s)}>
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <PaginationControls
                page={page}
                totalPages={totalPages}
                totalItems={totalItems}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
