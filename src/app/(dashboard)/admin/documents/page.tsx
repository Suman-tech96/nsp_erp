"use client";

import { useCallback, useState } from "react";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { StudentSearchSelect, type StudentSelectOption } from "@/components/shared/student-search-select";
import { usePagination } from "@/hooks/use-pagination";
import { uploadFileToCloudinary } from "@/lib/storage/client-upload";

interface DocItem {
  _id: string;
  title: string;
  category: string;
  fileName: string;
  fileSizeBytes: number;
  audience: string;
  targetStudentId?: { _id: string; name: string; studentIdCode?: string } | null;
  status: string;
  externalUrl?: string;
  signedDownload?: { url: string };
}

export default function AdminDocumentsPage() {
  const { data: docs = [], error: loadError, reload } = useCachedFetch<DocItem[]>("/api/v1/documents", { staleTimeMs: 5_000 });
  const { data: students = [] } = useCachedFetch<StudentSelectOption[]>("/api/v1/students?limit=100");
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedDocs,
  } = usePagination(docs, 10);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("study_material");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [audience, setAudience] = useState("everyone");
  const [targetStudentId, setTargetStudentId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState("study_material");
  const [editAudience, setEditAudience] = useState("everyone");
  const [editTargetStudentId, setEditTargetStudentId] = useState("");
  const [editFile, setEditFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const needsStudentSelector = category === "certificate" || audience === "parents";
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => reload(), [reload]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMsg(null);
    if (!selectedFile) {
      setError("Please select a PDF, JPG, or PNG file to upload.");
      return;
    }
    if (category === "certificate" && !targetStudentId) {
      setError("Please search and select the student for this certificate.");
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadFileToCloudinary(selectedFile, "documents");
      const res = await fetch("/api/v1/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          fileName: uploaded.fileName,
          fileSizeBytes: uploaded.fileSizeBytes,
          mimeType: uploaded.mimeType,
          externalUrl: uploaded.url,
          audience,
          ...(targetStudentId ? { targetStudentId } : {}),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Upload failed.");
        return;
      }
      setTitle("");
      setSelectedFile(null);
      setTargetStudentId("");
      setMsg("Uploaded to Cloudinary and published with expiring signed link.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleApprove(id: string) {
    await fetch("/api/v1/documents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "Published" }),
    });
    await load();
  }

  async function handleSaveEdit(id: string) {
    setError(null);
    setMsg(null);
    setSavingEdit(true);
    try {
      const payload: Record<string, string | number> = {
        id,
        title: editTitle,
        category: editCategory,
        audience: editAudience,
        targetStudentId: editTargetStudentId,
      };
      if (editFile) {
        const uploaded = await uploadFileToCloudinary(editFile, "documents");
        payload.fileName = uploaded.fileName;
        payload.fileSizeBytes = uploaded.fileSizeBytes;
        payload.mimeType = uploaded.mimeType;
        payload.externalUrl = uploaded.url;
      }
      const res = await fetch("/api/v1/documents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Failed to update document.");
        return;
      }
      setEditId(null);
      setEditFile(null);
      setMsg("Document updated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update document.");
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Documents Management</h1>
      {(error || loadError) && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error || loadError}</div>}
      {msg && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Share Document</CardTitle>
          <CardDescription>PDF / JPG / PNG up to 10 MB with expiring signed links (FR-032)</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="grid gap-3 sm:grid-cols-3">
            <Input placeholder="Document Title *" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <select
              value={category}
              onChange={(e) => {
                const next = e.target.value;
                setCategory(next);
                if (next === "certificate" && audience === "everyone") {
                  setAudience("parents");
                } else if (next !== "certificate" && audience !== "parents") {
                  setTargetStudentId("");
                }
              }}
              className="h-10 rounded-md border border-border bg-white px-2 text-sm"
            >
              <option value="study_material">Study Material</option>
              <option value="question_bank">Question Bank</option>
              <option value="past_paper">Past Paper</option>
              <option value="activity_file">Activity File</option>
              <option value="certificate">Certificate</option>
              <option value="institution_file">Institution File</option>
            </select>
            <select value={audience} onChange={(e) => setAudience(e.target.value)} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="everyone">Everyone</option>
              <option value="normal_students">Normal Students</option>
              <option value="course_students">Course Students</option>
              <option value="parents">Parents</option>
              <option value="teachers">Teachers</option>
            </select>
            {needsStudentSelector && (
              <StudentSearchSelect
                students={students}
                value={targetStudentId}
                onChange={setTargetStudentId}
                required={category === "certificate"}
                placeholder={
                  category === "certificate"
                    ? "Search & Select Student (Required for Certificate) *"
                    : "Search & Select Student (or leave blank for All Parents)"
                }
                className="sm:col-span-3"
              />
            )}
            <Input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              required
              className="sm:col-span-2"
            />
            <Button type="submit" disabled={uploading}>
              {uploading ? "Uploading to Cloudinary..." : "Upload & Publish"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Shared Documents</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {pagedDocs.length === 0 ? <EmptyState title="No documents uploaded yet" /> : pagedDocs.map((d) => (
            <div key={d._id} className="space-y-2 rounded border p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{d.title} <Badge variant="outline">{d.category}</Badge></p>
                  <p className="text-xs text-muted-foreground">
                    {d.fileName} • Audience: {d.audience}
                    {d.targetStudentId?.name
                      ? ` • Issued to: ${d.targetStudentId.name}${d.targetStudentId.studentIdCode ? ` (${d.targetStudentId.studentIdCode})` : ""}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {d.externalUrl && (
                    <a
                      href={d.signedDownload?.url ? `${d.signedDownload.url}&redirect=1` : d.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Open File
                    </a>
                  )}
                  <StatusBadge status={d.status} />
                  {d.status === "Pending approval" && (
                    <Button size="sm" onClick={() => handleApprove(d._id)}>Approve</Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditId(d._id);
                      setEditTitle(d.title);
                      setEditCategory(d.category);
                      setEditAudience(d.audience);
                      setEditTargetStudentId(d.targetStudentId?._id || "");
                      setEditFile(null);
                    }}
                  >
                    Edit
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => fetch(`/api/v1/documents?id=${d._id}`, { method: "DELETE" }).then(load)}>Delete</Button>
                </div>
              </div>
              {editId === d._id && (
                <div className="grid gap-2 rounded bg-muted/50 p-2.5 sm:grid-cols-4">
                  <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} placeholder="Title" />
                  <select value={editCategory} onChange={(e) => setEditCategory(e.target.value)} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                    <option value="study_material">Study Material</option>
                    <option value="question_bank">Question Bank</option>
                    <option value="past_paper">Past Paper</option>
                    <option value="activity_file">Activity File</option>
                    <option value="certificate">Certificate</option>
                    <option value="institution_file">Institution File</option>
                  </select>
                  <select value={editAudience} onChange={(e) => setEditAudience(e.target.value)} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                    <option value="everyone">Everyone</option>
                    <option value="normal_students">Normal Students</option>
                    <option value="course_students">Course Students</option>
                    <option value="parents">Parents</option>
                    <option value="teachers">Teachers</option>
                  </select>
                  <Input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setEditFile(e.target.files?.[0] || null)} />
                  {(editCategory === "certificate" || editAudience === "parents") && (
                    <StudentSearchSelect
                      students={students}
                      value={editTargetStudentId}
                      onChange={setEditTargetStudentId}
                      required={editCategory === "certificate"}
                      placeholder={
                        editCategory === "certificate"
                          ? "Search & Select Student (Required for Certificate) *"
                          : "Search & Select Student (or leave blank for All Parents)"
                      }
                      className="sm:col-span-4"
                    />
                  )}
                  <div className="flex items-center gap-2 sm:col-span-4">
                    <Button size="sm" disabled={savingEdit} onClick={() => handleSaveEdit(d._id)}>
                      {savingEdit ? "Saving..." : "Save Changes"}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditId(null)}>Cancel</Button>
                  </div>
                </div>
              )}
            </div>
          ))}
          <PaginationControls
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </CardContent>
      </Card>
    </div>
  );
}
