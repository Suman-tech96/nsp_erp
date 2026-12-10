import { connectDB } from "@/db/connection";
import { ok, fail } from "@/lib/api/response";

export async function GET() {
  try {
    await connectDB();
    return ok({
      status: "healthy",
      db: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database connection failed";
    return fail("DB_UNAVAILABLE", message, 500);
  }
}
