"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

interface AdminUser {
  _id: string;
  name: string;
  email: string;
  mobile?: string;
  role: string;
  status: string;
}

export default function SuperAdminAdminsPage() {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"admin" | "super_admin">("admin");
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editMobile, setEditMobile] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function loadAdmins() {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admins");
      const data = await res.json();
      if (data.success) setAdmins(data.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdmins();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetch("/api/v1/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, mobile, password, role }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Failed to create admin.");
        return;
      }
      setName("");
      setEmail("");
      setMobile("");
      setPassword("");
      setNotice("Account created.");
      await loadAdmins();
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError(null);
    const res = await fetch("/api/v1/admins", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: editing._id, name: editName, email: editEmail, mobile: editMobile }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Update failed.");
      return;
    }
    setEditing(null);
    setNotice("Admin updated.");
    await loadAdmins();
  }

  async function handleToggleStatus(a: AdminUser) {
    setError(null);
    const next = a.status === "active" ? "inactive" : "active";
    const res = await fetch("/api/v1/admins", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: a._id, status: next }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Status change failed.");
      return;
    }
    await loadAdmins();
  }

  async function handleArchive(a: AdminUser) {
    if (!window.confirm(`Deactivate ${a.name}?`)) return;
    setError(null);
    const res = await fetch(`/api/v1/admins?id=${a._id}`, { method: "DELETE" });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Archive failed.");
      return;
    }
    setNotice(`${a.name} deactivated.`);
    await loadAdmins();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Admin Accounts</h1>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Create Admin / Super Admin</CardTitle>
          <CardDescription>Full CRUD via <code>/api/v1/admins</code></CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Input placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
            <Input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Input placeholder="Mobile (optional)" value={mobile} onChange={(e) => setMobile(e.target.value)} />
            <PasswordInput placeholder="Password (min 8)" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <div className="flex gap-2">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as "admin" | "super_admin")}
                className="h-10 rounded-md border border-border bg-white px-2 text-sm"
              >
                <option value="admin">Admin</option>
                <option value="super_admin">Super Admin</option>
              </select>
              <Button type="submit" disabled={saving}>{saving ? "..." : "Add"}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {editing && (
        <Card className="border-primary">
          <CardHeader>
            <CardTitle>Edit: {editing.email}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdate} className="flex flex-wrap gap-3">
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Name" required className="w-48" />
              <Input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="Email" required className="w-56" />
              <Input value={editMobile} onChange={(e) => setEditMobile(e.target.value)} placeholder="Mobile" className="w-44" />
              <Button type="submit">Save</Button>
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Existing Admins</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : admins.length === 0 ? (
            <EmptyState title="No admin accounts found" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2 pr-4">Mobile</th>
                    <th className="py-2 pr-4">Role</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {admins.map((a) => (
                    <tr key={a._id}>
                      <td className="py-2 pr-4 font-medium">{a.name}</td>
                      <td className="py-2 pr-4">{a.email}</td>
                      <td className="py-2 pr-4">{a.mobile || "-"}</td>
                      <td className="py-2 pr-4 capitalize">{a.role.replace("_", " ")}</td>
                      <td className="py-2 pr-4"><StatusBadge status={a.status} /></td>
                      <td className="py-2">
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditing(a);
                              setEditName(a.name);
                              setEditEmail(a.email);
                              setEditMobile(a.mobile || "");
                            }}
                          >
                            Edit
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleToggleStatus(a)}>
                            {a.status === "active" ? "Pause" : "Activate"}
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => handleArchive(a)}>
                            Delete
                          </Button>
                        </div>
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
