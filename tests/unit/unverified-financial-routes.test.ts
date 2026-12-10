import { describe, expect, it, vi } from "vitest";
import * as testnetTransaction from "@/app/api/testnet/transaction/route";
import * as bankPayments from "@/app/api/banking/pi-payments/route";
import * as transactions from "@/app/api/transactions/route";
import { NextRequest } from "next/server";
import * as gcvTransaction from "@/app/api/saib/gcv/process-transaction/route";

describe("unverified financial operations", () => {
  it.each([
    ["testnet transaction", testnetTransaction.POST],
    ["banking payment, settlement and conversion", bankPayments.POST],
    ["banking rate and status", bankPayments.GET],
    ["transaction processing", transactions.POST],
    ["mock transaction history", transactions.GET],
  ] as const)("rejects %s without reporting success", async (_name, handler) => {
    const response = handler();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ success: false });
  });

  describe("Pi GCV Testnet transaction", () => {
    it("requires admin authorization", async () => {
      vi.stubEnv("PI_PAYMENT_ADMIN_TOKEN", "test-admin-token");
      vi.stubEnv("PI_TESTNET_APP_WALLET_SEED", "test-wallet-seed");
      const request = new NextRequest("http://localhost/api/saib/gcv/process-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ destination: "G".repeat(56), amount: 0.5 }),
      });
      const response = await gcvTransaction.POST(request);
      expect(response.status).toBe(401);
      expect(response.headers.get("cache-control")).toBe("no-store");
      vi.unstubAllEnvs();
    });

    it("rejects invalid transaction hash verification", async () => {
      const request = new NextRequest("http://localhost/api/saib/gcv/process-transaction");
      const response = await gcvTransaction.GET(request);
      expect(response.status).toBe(400);
    });
  });
});
