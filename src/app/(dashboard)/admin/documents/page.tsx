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
import { usePagination } from "@/hooks/use-pagination";
import { uploadFileToCloudinary } from "@/lib/storage/client-upload";

interface DocItem {
  _id: string;
  title: string;
  category: string;
  fileName: string;
  fileSizeBytes: number;
  audience: string;
  status: string;
  externalUrl?: string;
  signedDownload?: { url: string };
}

export default function AdminDocumentsPage() {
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
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [audience, setAudience] = useState("everyone");
  const [uploading, setUploading] = useState(false);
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

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Documents Management</h1>
      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Share Document</CardTitle>
          <CardDescription>PDF / JPG / PNG up to 10 MB with expiring signed links (FR-032)</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="grid gap-3 sm:grid-cols-3">
            <Input placeholder="Document Title *" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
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
            <div key={d._id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3 text-sm">
              <div>
                <p className="font-medium">{d.title} <Badge variant="outline">{d.category}</Badge></p>
                <p className="text-xs text-muted-foreground">{d.fileName} • Audience: {d.audience}</p>
              </div>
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
                {d.status === "Pending approval" && (
                  <Button size="sm" onClick={() => handleApprove(d._id)}>Approve</Button>
                )}
                <Button size="sm" variant="destructive" onClick={() => fetch(`/api/v1/documents?id=${d._id}`, { method: "DELETE" }).then(load)}>Delete</Button>
              </div>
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
