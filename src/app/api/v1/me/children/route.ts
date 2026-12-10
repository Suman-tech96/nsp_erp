import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api/response";
import { requireAuth } from "@/lib/rbac/guard";
import { getChildrenForParent } from "@/modules/shared/parent.service";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;
  if (auth.user.role !== "parent") {
    return fail("FORBIDDEN", "Only Parent accounts can access linked children.", 403);
  }

  const result = await getChildrenForParent(auth.user.id);
  return ok(result);
}
