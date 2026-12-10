import { NextRequest } from "next/server";
import { connectDB } from "@/db/connection";
import { UserModel } from "@/db/models/access/user.model";
import { clearAuthCookies } from "@/lib/auth/jwt";
import { ok } from "@/lib/api/response";
import { requireAuth } from "@/lib/rbac/guard";
import { recordAudit } from "@/modules/shared/audit.service";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.ok) {
    await connectDB();
    // Increment sessionVersion so existing tokens are invalidated (FR-004)
    await UserModel.findByIdAndUpdate(auth.user.id, { $inc: { sessionVersion: 1 } });
    await recordAudit({
      actorId: auth.user.id,
      actorRole: auth.user.role,
      action: "logout",
      area: "auth",
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });
  }
  await clearAuthCookies();
  return ok({ loggedOut: true });
}
