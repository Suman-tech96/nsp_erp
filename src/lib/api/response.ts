import { NextResponse } from "next/server";
import type { ApiMeta, ApiResponse } from "@/types/api";

export function ok<T>(data: T, status = 200, meta?: ApiMeta) {
  const body: ApiResponse<T> = { success: true, data, ...(meta ? { meta } : {}) };
  return NextResponse.json(body, { status });
}

export function fail(
  code: string,
  message: string,
  status = 400,
  details?: unknown
) {
  const body: ApiResponse<never> = {
    success: false,
    error: { code, message, ...(details !== undefined ? { details } : {}) },
  };
  return NextResponse.json(body, { status });
}
