"use client";

import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { invalidateApiCache, useCachedFetch } from "@/hooks/use-cached-fetch";
import { useDebouncedValue } from "@/hooks/use-debounce";
import { usePagination } from "@/hooks/use-pagination";

interface ParentRecord {
  _id: string;
  name: string;
  email: string;
  mobile?: string;
  address?: string;
  occupation?: string;
}

interface LinkRecord {
  _id: string;
  relation: string;
  status: string;
  parentId?: { _id?: string; name: string; email: string };
  studentId?: { name: string; studentIdCode?: string; isMinor?: boolean };
  consent?: { version: string; consentedAt: string; method: string };
}

export default function AdminParentsPage() {
  const {
    data: parents = [],
    loading: loadingParents,
    reload: reloadParents,
  } = useCachedFetch<ParentRecord[]>("/api/v1/parents");
  const {
    data: links = [],
    loading: loadingLinks,
    reload: reloadLinks,
  } = useCachedFetch<LinkRecord[]>("/api/v1/parent-links");
  const loading = loadingParents || loadingLinks;

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 200);

  const [editing, setEditing] = useState<ParentRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editMobile, setEditMobile] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editOccupation, setEditOccupation] = useState("");
  const [editPassword, setEditPassword] = useState("");

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    invalidateApiCache("/api/v1/parents");
    invalidateApiCache("/api/v1/parent-links");
    invalidateApiCache("/api/v1/students");
    await Promise.all([reloadParents(), reloadLinks()]);
  }, [reloadParents, reloadLinks]);

  const linksByParent = useMemo(() => {
    const map = new Map<string, LinkRecord[]>();
    for (const l of links) {
      const key = l.parentId?._id || l.parentId?.email || "";
      if (!key) continue;
      const arr = map.get(key) ?? [];
      arr.push(l);
      map.set(key, arr);
    }
    return map;
  }, [links]);

  const filteredParents = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return parents;
    return parents.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        (p.mobile || "").toLowerCase().includes(q)
    );
  }, [parents, debouncedSearch]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems,
  } = usePagination(filteredParents, 10);

  async function handleUpdateParent(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError(null);
    setMessage(null);
    const res = await fetch("/api/v1/parents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editing._id,
        name: editName,
        email: editEmail,
        mobile: editMobile,
        address: editAddress,
        occupation: editOccupation,
        ...(editPassword ? { password: editPassword } : {}),
      }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Update failed.");
      return;
    }
    setEditing(null);
    setEditPassword("");
    setMessage("Parent details updated.");
    await loadAll();
  }

  async function handleDeactivateParent(p: ParentRecord) {
    if (!window.confirm(`Deactivate parent account for ${p.name}?`)) return;
    const res = await fetch(`/api/v1/parents?id=${p._id}`, { method: "DELETE" });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Deactivation failed.");
      return;
    }
    setMessage(`${p.name} deactivated.`);
    await loadAll();
  }

  async function handleVerify(linkId: string, decision: "verified" | "rejected") {
    setError(null);
    const res = await fetch("/api/v1/parent-links", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ linkId, decision }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Verification failed.");
      return;
    }
    setMessage(`Parent link ${decision}.`);
    await loadAll();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Parents</h1>
        <p className="text-sm text-muted-foreground">
          Parent accounts and child links are created from student admission forms. Use Edit to update parent details.
        </p>
      </div>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {message && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{message}</div>}

      {editing && (
        <Card className="border-primary">
          <CardHeader>
            <CardTitle>Edit Parent: {editing.email}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdateParent} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Name" required />
              <Input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="Email" required />
              <Input value={editMobile} onChange={(e) => setEditMobile(e.target.value)} placeholder="Mobile" />
              <Input value={editAddress} onChange={(e) => setEditAddress(e.target.value)} placeholder="Address" />
              <Input value={editOccupation} onChange={(e) => setEditOccupation(e.target.value)} placeholder="Occupation" />
              <PasswordInput minLength={8} value={editPassword} onChange={(e) => setEditPassword(e.target.value)} placeholder="New Password (optional)" />
              <div className="flex gap-2">
                <Button type="submit">Save Changes</Button>
                <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>Parent Directory</CardTitle>
          <Input
            placeholder="Search parent name, email, mobile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
          />
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : paginatedItems.length === 0 ? (
            <EmptyState title="No parents registered yet" />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Email</th>
                      <th className="py-2 pr-3">Mobile</th>
                      <th className="py-2 pr-3">Address</th>
                      <th className="py-2 pr-3">Occupation</th>
                      <th className="py-2 pr-3">Linked Child &amp; Consent</th>
                      <th className="py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedItems.map((p) => {
                      const childLinks = linksByParent.get(p._id) ?? linksByParent.get(p.email) ?? [];
                      return (
                        <tr key={p._id}>
                          <td className="py-2 pr-3 font-medium">{p.name}</td>
                          <td className="py-2 pr-3 text-xs">{p.email}</td>
                          <td className="py-2 pr-3 text-xs">{p.mobile || "-"}</td>
                          <td className="py-2 pr-3 text-xs">{p.address || "-"}</td>
                          <td className="py-2 pr-3 text-xs">{p.occupation || "-"}</td>
                          <td className="py-2 pr-3 text-xs">
                            {childLinks.length === 0 ? (
                              <span className="text-muted-foreground">-</span>
                            ) : (
                              <div className="space-y-1">
                                {childLinks.map((l) => (
                                  <div key={l._id} className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-medium">{l.studentId?.name}</span>
                                    <StatusBadge status={l.status} />
                                    {l.status === "pending" && (
                                      <>
                                        <Button type="button" size="sm" onClick={() => handleVerify(l._id, "verified")}>Verify</Button>
                                        <Button type="button" size="sm" variant="outline" onClick={() => handleVerify(l._id, "rejected")}>Reject</Button>
                                      </>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="py-2">
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setEditing(p);
                                  setEditName(p.name);
                                  setEditEmail(p.email);
                                  setEditMobile(p.mobile || "");
                                  setEditAddress(p.address || "");
                                  setEditOccupation(p.occupation || "");
                                }}
                              >
                                Edit
                              </Button>
                              <Button type="button" size="sm" variant="destructive" onClick={() => handleDeactivateParent(p)}>
                                Deactivate
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <PaginationControls
                page={page}
                totalPages={totalPages}
                totalItems={totalItems}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
