"use client";

import { useMemo } from "react";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";

interface ParticipationCert {
  _id: string;
  activityId?: { name: string; category: string };
  certificateTitle?: string;
  certificateNumber?: string;
  issuedAt?: string;
}

interface DocCert {
  _id: string;
  title: string;
  category: string;
  fileName: string;
  externalUrl?: string;
  signedDownload?: { url: string };
  createdAt?: string;
}

export default function StudentCertificatesPage() {
  const { data: participation = [], loading: loadingPart } =
    useCachedFetch<ParticipationCert[]>("/api/v1/participation", { staleTimeMs: 5_000 });
  const { data: docs = [], loading: loadingDocs } =
    useCachedFetch<DocCert[]>("/api/v1/documents", { staleTimeMs: 5_000 });

  const combined = useMemo(() => {
    const activityCerts = participation
      .filter((x) => Boolean(x.certificateNumber))
      .map((x) => ({
        id: `act-${x._id}`,
        title: x.certificateTitle || "Activity Certificate",
        subtitle: x.activityId?.name || "Activity",
        badge: x.certificateNumber || "Issued",
        date: x.issuedAt,
        downloadUrl: undefined as string | undefined,
      }));

    const docCerts = docs
      .filter((d) => d.category === "certificate")
      .map((d) => ({
        id: `doc-${d._id}`,
        title: d.title,
        subtitle: d.fileName,
        badge: "Certificate",
        date: d.createdAt,
        downloadUrl: d.signedDownload?.url ? `${d.signedDownload.url}&redirect=1` : d.externalUrl,
      }));

    return [...docCerts, ...activityCerts];
  }, [participation, docs]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedCerts,
  } = usePagination(combined, 10);

  const loading = loadingPart || loadingDocs;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">My Certificates</h1>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading certificates...</p>
      ) : pagedCerts.length === 0 ? (
        <EmptyState title="No certificates issued yet" />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {pagedCerts.map((c) => (
              <Card key={c.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle>{c.title}</CardTitle>
                      <CardDescription>{c.subtitle}</CardDescription>
                    </div>
                    <Badge variant="success">{c.badge}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    Issued on {c.date ? new Date(c.date).toLocaleDateString("en-GB") : "-"}
                  </span>
                  {c.downloadUrl && (
                    <a
                      href={c.downloadUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-primary hover:underline"
                    >
                      View / Download Certificate →
                    </a>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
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
    </div>
  );
}
