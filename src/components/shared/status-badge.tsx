import { Badge } from "@/components/ui/badge";

const STATUS_MAP: Record<string, "default" | "success" | "warning" | "danger" | "outline"> = {
  active: "success",
  approved: "success",
  published: "success",
  present: "success",
  pending: "warning",
  draft: "outline",
  submitted: "default",
  late: "warning",
  excused: "default",
  rejected: "danger",
  absent: "danger",
  inactive: "outline",
  deactivated: "danger",
};

export function StatusBadge({ status }: { status: string }) {
  const variant = STATUS_MAP[status.toLowerCase()] ?? "outline";
  return <Badge variant={variant}>{status}</Badge>;
}
