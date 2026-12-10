import { NextResponse } from "next/server";
import { connectDB } from "@/db/connection";
import { UserModel } from "@/db/models/access/user.model";
import { InstitutionSettingModel } from "@/db/models/system/institution-setting.model";
import { hashPassword } from "@/lib/auth/password";
import { ok, fail } from "@/lib/api/response";

/**
 * Chain-system bootstrap: Seeds ONLY the initial Super Admin account and
 * default institution settings from environment variables.
 * Super Admin then creates Admins, and Admins create Teachers/Students/Parents.
 */
export async function POST() {
  if (process.env.NODE_ENV === "production") {
    return fail("FORBIDDEN", "Seed endpoint is disabled in production.", 403);
  }

  try {
    await connectDB();
    await InstitutionSettingModel.findOneAndUpdate(
      {},
      { $setOnInsert: { institutionName: "Nitya Sundaram Institution" } },
      { upsert: true }
    );

    const email = (process.env.SEED_SUPER_ADMIN_EMAIL || "superadmin@erp.local").trim().toLowerCase();
    const name = process.env.SEED_SUPER_ADMIN_NAME || "Super Admin";
    const mobile = process.env.SEED_SUPER_ADMIN_MOBILE || undefined;
    const defaultPassword = process.env.SEED_DEFAULT_PASSWORD || "Password@123";
    const passwordHash = await hashPassword(defaultPassword);

    await UserModel.findOneAndUpdate(
      { email },
      {
        $setOnInsert: {
          name,
          role: "super_admin",
          email,
          ...(mobile ? { mobile } : {}),
          passwordHash,
          studentTypes: [],
          status: "active",
          sessionVersion: 1,
        },
      },
      { upsert: true }
    );

    return ok({
      seeded: 1,
      role: "super_admin",
      email,
      message: "Super Admin seeded. Log in with email & password to create Admins in chain.",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Seed failed";
    return fail("SEED_ERROR", msg, 500);
  }
}
