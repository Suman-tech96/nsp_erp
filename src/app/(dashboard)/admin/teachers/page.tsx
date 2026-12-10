"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";

interface StaffItem {
  _id: string;
  employeeCode: string;
  name: string;
  email: string;
  mobile?: string;
  specialisations: string[];
  qualification?: string;
  status: "active" | "inactive";
}

export default function AdminTeachersPage() {
  const [staff, setStaff] = useState<StaffItem[]>([]);
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedStaff,
  } = usePagination(staff, 10);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [specialisations, setSpecialisations] = useState("");
  const [qualification, setQualification] = useState("");
  const [password, setPassword] = useState("");

  const [editing, setEditing] = useState<StaffItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editMobile, setEditMobile] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editSpecs, setEditSpecs] = useState("");
  const [editQualification, setEditQualification] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadStaff() {
    setLoading(true);
    try {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      const res = await fetch(`/api/v1/staff${qs}`);
      const data = await res.json();
      if (data.success) setStaff(data.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStaff();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const specs = specialisations.split(",").map((s) => s.trim()).filter(Boolean);

    const res = await fetch("/api/v1/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, mobile, specialisations: specs, qualification, ...(password ? { password } : {}) }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Failed to add teacher.");
      return;
    }
    setName("");
    setEmail("");
    setMobile("");
    setSpecialisations("");
    setQualification("");
    setPassword("");
    setNotice(`Teacher added (${data.data.employeeCode}).`);
    await loadStaff();
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const specs = editSpecs.split(",").map((s) => s.trim()).filter(Boolean);
    const res = await fetch("/api/v1/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editing._id,
        name: editName,
        email: editEmail,
        mobile: editMobile,
        ...(editPassword ? { password: editPassword } : {}),
        specialisations: specs,
        qualification: editQualification,
      }),
    });
    const data = await res.json();
    if (data.success) {
      setEditing(null);
      setEditPassword("");
      setNotice("Staff profile updated.");
      await loadStaff();
    }
  }

  async function handleDelete(item: StaffItem) {
    if (!window.confirm(`Delete teacher ${item.name}?`)) return;
    const res = await fetch(`/api/v1/staff?id=${item._id}`, { method: "DELETE" });
    const data = await res.json();
    if (data.success) {
      setNotice(`${item.name} deleted.`);
      await loadStaff();
    }
  }

  async function toggleStatus(item: StaffItem) {
    const next = item.status === "active" ? "inactive" : "active";
    await fetch("/api/v1/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item._id, status: next }),
    });
    await loadStaff();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Teachers &amp; Instructors</h1>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Add Teacher / Instructor</CardTitle>
          <CardDescription>One role covers both Activity &amp; Academic work (FR-011)</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Input placeholder="Full Name *" value={name} onChange={(e) => setName(e.target.value)} required />
            <Input type="email" placeholder="Email *" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Input placeholder="Mobile (optional)" value={mobile} onChange={(e) => setMobile(e.target.value)} />
            <Input
              placeholder="Specialisations (comma separated, e.g. Yoga, Math)"
              value={specialisations}
              onChange={(e) => setSpecialisations(e.target.value)}
            />
            <Input placeholder="Qualification (e.g. M.Sc, B.Ed)" value={qualification} onChange={(e) => setQualification(e.target.value)} />
            <PasswordInput minLength={8} placeholder="Password (min 8 chars) *" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <Button type="submit" className="sm:col-span-2 lg:col-span-3 w-fit">Add Teacher / Instructor</Button>
          </form>
        </CardContent>
      </Card>

      {editing && (
        <Card className="border-primary">
          <CardHeader>
            <CardTitle>Edit Staff: {editing.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Full Name"
                required
              />
              <Input
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder="Email"
                required
              />
              <Input
                value={editMobile}
                onChange={(e) => setEditMobile(e.target.value)}
                placeholder="Mobile"
              />
              <Input
                value={editSpecs}
                onChange={(e) => setEditSpecs(e.target.value)}
                placeholder="Specialisations (comma separated)"
              />
              <Input
                value={editQualification}
                onChange={(e) => setEditQualification(e.target.value)}
                placeholder="Qualification"
              />
              <PasswordInput
                minLength={8}
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="New Password (optional)"
              />
              <div className="flex gap-2">
                <Button type="submit">Save</Button>
                <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Staff Directory</CardTitle>
            <div className="flex gap-2">
              <Input placeholder="Search name, code, skill..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-56" />
              <Button variant="outline" onClick={loadStaff}>Search</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading staff...</p>
          ) : staff.length === 0 ? (
            <EmptyState title="No teachers or instructors added yet" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Qualification</th>
                    <th className="py-2 pr-3">Specialisations</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {pagedStaff.map((s) => (
                    <tr key={s._id}>
                      <td className="py-2 pr-3 font-mono text-xs">{s.employeeCode}</td>
                      <td className="py-2 pr-3 font-medium">{s.name}</td>
                      <td className="py-2 pr-3 text-xs">{s.email}</td>
                      <td className="py-2 pr-3 text-xs">{s.qualification || "-"}</td>
                      <td className="py-2 pr-3">
                        <div className="flex flex-wrap gap-1">
                          {s.specialisations.map((sp) => (
                            <Badge key={sp} variant="outline">{sp}</Badge>
                          ))}
                        </div>
                      </td>
                      <td className="py-2 pr-3"><StatusBadge status={s.status} /></td>
                      <td className="py-2">
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditing(s);
                              setEditName(s.name);
                              setEditEmail(s.email);
                              setEditMobile(s.mobile || "");
                              setEditSpecs(s.specialisations.join(", "));
                              setEditQualification(s.qualification || "");
                            }}
                          >
                            Edit
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => toggleStatus(s)}>
                            {s.status === "active" ? "Set Inactive" : "Activate"}
                          </Button>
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
