"use client";

import { useCallback, useState } from "react";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";
import { uploadFileToCloudinary } from "@/lib/storage/client-upload";

interface DocItem {
  _id: string;
  title: string;
  category: string;
  fileName: string;
  status: string;
  externalUrl?: string;
  signedDownload?: { url: string };
}

export default function TeacherUploadsPage() {
  const { data: docs = [], reload } = useCachedFetch<DocItem[]>("/api/v1/documents");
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
  const [audience, setAudience] = useState("course_students");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState("study_material");
  const [editFile, setEditFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => reload(), [reload]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setError(null);
    if (!selectedFile) {
      setError("Please select a PDF, JPG, or PNG file to upload.");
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
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Upload failed.");
        return;
      }
      setTitle("");
      setSelectedFile(null);
      setMsg("Uploaded to Cloudinary (Pending Admin approval).");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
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
        audience: editCategory === "activity_file" ? "normal_students" : "course_students",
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
        setError(data.error?.message || "Failed to update upload.");
        return;
      }
      setEditId(null);
      setEditFile(null);
      setMsg("Upload updated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update upload.");
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Document Uploads</h1>
      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}
      <Card>
        <CardHeader>
          <CardTitle>Upload Material</CardTitle>
          <CardDescription>PDF / JPG / PNG up to 10 MB (FR-032)</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="grid gap-3 sm:grid-cols-3">
            <Input placeholder="Title *" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <select
              value={category}
              onChange={(e) => {
                const val = e.target.value;
                setCategory(val);
                setAudience(val === "activity_file" ? "normal_students" : "course_students");
              }}
              className="h-10 rounded-md border border-border bg-white px-2 text-sm"
            >
              <option value="study_material">Study Material</option>
              <option value="question_bank">Question Bank</option>
              <option value="activity_file">Activity File</option>
            </select>
            <select value={audience} onChange={(e) => setAudience(e.target.value)} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="course_students">Course Students</option>
              <option value="normal_students">Normal Students</option>
              <option value="everyone">Everyone</option>
              <option value="parents">Parents</option>
            </select>
            <Input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              required
              className="sm:col-span-2"
            />
            <Button type="submit" disabled={uploading}>
              {uploading ? "Uploading to Cloudinary..." : "Upload"}
            </Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>My Uploads</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {pagedDocs.length === 0 ? <EmptyState title="No uploads yet" /> : pagedDocs.map((d) => (
            <div key={d._id} className="space-y-2 rounded border p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{d.title} ({d.fileName})</span>
                <div className="flex items-center gap-2">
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
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditId(d._id);
                      setEditTitle(d.title);
                      setEditCategory(d.category);
                      setEditFile(null);
                    }}
                  >
                    Edit
                  </Button>
                </div>
              </div>
              {editId === d._id && (
                <div className="grid gap-2 rounded bg-muted/50 p-2.5 sm:grid-cols-3">
                  <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} placeholder="Title" />
                  <select value={editCategory} onChange={(e) => setEditCategory(e.target.value)} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                    <option value="study_material">Study Material</option>
                    <option value="question_bank">Question Bank</option>
                    <option value="activity_file">Activity File</option>
                  </select>
                  <Input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setEditFile(e.target.files?.[0] || null)} />
                  <div className="flex items-center gap-2 sm:col-span-3">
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
