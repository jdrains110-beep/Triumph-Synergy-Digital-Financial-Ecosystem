import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const horizon =
    process.env.STELLAR_HORIZON_URL?.replace(/\/$/, "") ||
    "https://api.testnet.minepi.com";

  try {
    const [ledgersResponse, feeResponse] = await Promise.all([
      fetch(`${horizon}/ledgers?order=desc&limit=1`, {
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      }),
      fetch(`${horizon}/fee_stats`, {
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      }),
    ]);

    if (!ledgersResponse.ok || !feeResponse.ok) {
      return NextResponse.json(
        { ok: false, source: "pi-testnet-horizon", error: "Pi node feed unavailable" },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    const ledgerPayload = await ledgersResponse.json();
    const feePayload = await feeResponse.json();
    const ledger = ledgerPayload._embedded?.records?.[0];

    return NextResponse.json({
      ok: true,
      network: "pi-testnet",
      source: "pi-testnet-horizon",
      horizon,
      latestLedger: ledger?.sequence ?? null,
      latestLedgerHash: ledger?.hash ?? null,
      closedAt: ledger?.closed_at ?? null,
      feeStats: feePayload,
      refreshedAt: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        source: "pi-testnet-horizon",
        error: error instanceof Error ? error.message : "Pi node feed unavailable",
      },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST() {
  return NextResponse.json(
    { error: "Use /api/pi/payment for verified Pi Testnet payments" },
    { status: 405, headers: { "Cache-Control": "no-store" } },
  );
}
