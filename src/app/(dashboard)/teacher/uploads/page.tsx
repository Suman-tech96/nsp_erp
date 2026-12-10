"use client";

import { useCallback, useState } from "react";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { uploadFileToCloudinary } from "@/lib/storage/client-upload";

interface DocItem {
  _id: string;
  title: string;
  category: string;
  fileName: string;
  status: string;
  externalUrl?: string;
}

export default function TeacherUploadsPage() {
  const { data: docs = [], reload } = useCachedFetch<DocItem[]>("/api/v1/documents");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("study_material");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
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
          audience: category === "activity_file" ? "normal_students" : "course_students",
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
          <form onSubmit={handleUpload} className="grid gap-3 sm:grid-cols-2">
            <Input placeholder="Title *" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="study_material">Study Material</option>
              <option value="question_bank">Question Bank</option>
              <option value="activity_file">Activity File</option>
            </select>
            <Input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              required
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
          {docs.length === 0 ? <EmptyState title="No uploads yet" /> : docs.map((d) => (
            <div key={d._id} className="flex items-center justify-between rounded border p-3 text-sm">
              <span>{d.title} ({d.fileName})</span>
              <StatusBadge status={d.status} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
