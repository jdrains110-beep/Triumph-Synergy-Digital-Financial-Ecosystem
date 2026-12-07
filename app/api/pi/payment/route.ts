import { timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { Asset, Horizon, Keypair, Operation, StrKey, TransactionBuilder } from "@stellar/stellar-sdk";

// Pi Testnet only. There is deliberately no mainnet path in this route.
const TESTNET_HORIZON = "https://api.testnet.minepi.com";
const TESTNET_PASSPHRASE = "Pi Testnet";
const MAX_PAYMENT_PI = 10;

const NO_STORE = { "Cache-Control": "no-store" };

function fail(status: number, error: string) {
  return NextResponse.json({ success: false, error }, { status, headers: NO_STORE });
}

function isAuthorized(request: NextRequest): boolean {
  const expected = process.env.PI_PAYMENT_ADMIN_TOKEN;
  const provided = request.headers.get("x-admin-token");
  if (!expected || !provided) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Submit a Pi Testnet payment from the app wallet and verify it on Horizon.
 * POST /api/pi/payment  (header X-Admin-Token, body { destination, amount })
 */
export async function POST(request: NextRequest) {
  if (!process.env.PI_PAYMENT_ADMIN_TOKEN || !process.env.PI_TESTNET_APP_WALLET_SEED) {
    return fail(503, "Testnet payments are not configured.");
  }
  if (!isAuthorized(request)) return fail(401, "Unauthorized");

  let body: { destination?: unknown; amount?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail(400, "Invalid JSON body");
  }

  const destination = typeof body.destination === "string" ? body.destination : "";
  const amount = Number(body.amount);
  if (!StrKey.isValidEd25519PublicKey(destination)) return fail(400, "Invalid destination");
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_PAYMENT_PI) {
    return fail(400, `Amount must be greater than 0 and at most ${MAX_PAYMENT_PI} test-PI`);
  }

  try {
    const server = new Horizon.Server(TESTNET_HORIZON);
    const source = Keypair.fromSecret(process.env.PI_TESTNET_APP_WALLET_SEED as string);
    const feeStats = await server.feeStats();
    const fee = String(Number(feeStats.last_ledger_base_fee) * 2);

    const account = await server.loadAccount(source.publicKey());
    const tx = new TransactionBuilder(account, { fee, networkPassphrase: TESTNET_PASSPHRASE })
      .addOperation(Operation.payment({ destination, asset: Asset.native(), amount: amount.toFixed(7) }))
      .setTimeout(60)
      .build();
    tx.sign(source);

    const submitted = await server.submitTransaction(tx);
    const verified = await server.transactions().transaction(submitted.hash).call();
    if (!verified.successful) return fail(502, "Payment was submitted but not successful on Testnet");

    return NextResponse.json(
      { success: true, hash: submitted.hash, ledger: verified.ledger_attr, verified: true, network: "pi-testnet" },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("Testnet payment failed:", error instanceof Error ? error.message : error);
    return fail(502, "Testnet payment failed");
  }
}

/**
 * Verify a Testnet transaction hash on Horizon.
 * GET /api/pi/payment?hash=...
 */
export async function GET(request: NextRequest) {
  const hash = new URL(request.url).searchParams.get("hash") ?? "";
  if (!/^[0-9a-f]{64}$/i.test(hash)) return fail(400, "Invalid hash");
  try {
    const server = new Horizon.Server(TESTNET_HORIZON);
    const tx = await server.transactions().transaction(hash).call();
    return NextResponse.json(
      { hash, successful: tx.successful, ledger: tx.ledger_attr, created_at: tx.created_at, network: "pi-testnet" },
      { headers: NO_STORE },
    );
  } catch {
    return fail(404, "Transaction not found on Testnet");
  }
}
