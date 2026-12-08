import { describe, expect, it } from "vitest";
import * as testnetTransaction from "@/app/api/testnet/transaction/route";
import * as bankPayments from "@/app/api/banking/pi-payments/route";
import * as transactions from "@/app/api/transactions/route";
import * as gcvTransaction from "@/app/api/saib/gcv/process-transaction/route";

describe("unverified financial operations", () => {
  it.each([
    ["testnet transaction", testnetTransaction.POST],
    ["banking payment, settlement and conversion", bankPayments.POST],
    ["banking rate and status", bankPayments.GET],
    ["transaction processing", transactions.POST],
    ["mock transaction history", transactions.GET],
    ["GCV transaction", gcvTransaction.POST],
    ["GCV readiness", gcvTransaction.GET],
  ] as const)("rejects %s without reporting success", async (_name, handler) => {
    const response = handler();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ success: false });
  });
});
