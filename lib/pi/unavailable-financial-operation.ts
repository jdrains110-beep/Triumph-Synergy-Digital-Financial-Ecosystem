import { NextResponse } from "next/server";

export function unavailableFinancialOperation() {
  return NextResponse.json(
    { success: false, error: "This operation is unavailable until verified settlement is implemented." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
