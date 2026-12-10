"use client";

import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";

interface DocItem { _id: string; title: string; category: string; fileName: string; externalUrl?: string; signedDownload?: { url: string } }

export default function StudentStudyMaterialsPage() {
  const { data: docs = [], loading } = useCachedFetch<DocItem[]>("/api/v1/documents");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Study Materials &amp; Shared Files</h1>
      {loading ? <p className="text-sm text-muted-foreground">Loading...</p> : docs.length === 0 ? <EmptyState title="No study materials shared yet" /> : (
        <div className="grid gap-4 sm:grid-cols-2">
          {docs.map((d) => (
            <Card key={d._id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle>{d.title}</CardTitle>
                    <CardDescription>{d.fileName}</CardDescription>
                  </div>
                  <Badge variant="outline">{d.category.replace("_", " ")}</Badge>
                </div>
              </CardHeader>
              <CardContent className="text-sm">
                <a
                  href={d.signedDownload?.url ? `${d.signedDownload.url}&redirect=1` : d.externalUrl || "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-primary hover:underline"
                >
                  Download (Signed Link) →
                </a>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
