import { describe, expect, it } from "vitest";
import * as piPayment from "@/app/api/pi/payment/route";
import * as piValue from "@/app/api/pi/value/route";
import * as testnetTransaction from "@/app/api/testnet/transaction/route";
import * as bankPayments from "@/app/api/banking/pi-payments/route";
import * as transactions from "@/app/api/transactions/route";
import * as gcvTransaction from "@/app/api/saib/gcv/process-transaction/route";

describe("unverified financial operations", () => {
  it.each([
    ["Pi payment creation", piPayment.POST],
    ["legacy Pi payment status", piPayment.GET],
    ["Pi value payment", piValue.POST],
    ["unverified Pi value", piValue.GET],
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
