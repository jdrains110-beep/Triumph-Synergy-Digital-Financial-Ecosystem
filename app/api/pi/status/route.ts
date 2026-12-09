/**
 * Pi Network Status API
 * Returns comprehensive status of Pi Network integration
 */

import { type NextRequest, NextResponse } from "next/server";
import { getPiNodeSummary } from "@/lib/pi-node/registry";

export const dynamic = "force-dynamic";

type PiIntegrationStatus = {
  status: "operational" | "degraded" | "offline";
  timestamp: string;
  version: string;

  // SDK Status
  sdk: {
    available: boolean;
    version: string;
    sandbox: boolean;
  };

  // API Status
  api: {
    approve: boolean;
    complete: boolean;
    value: boolean;
    webhooks: boolean;
  };

  // Payment Configuration
  payments: {
    enabled: boolean;
    minAmount: number;
    maxAmount: number;
    internalMultiplier: number;
    externalMultiplier: number;
    stellarSettlement: boolean;
  };

  // Integration Status
  integrations: {
    cloudflare: boolean;
    github: boolean;
    stellar: boolean;
    supabase: boolean;
  };

  // Pi Node Status
  nodes: {
    total: number;
    configured: number;
    unconfigured: number;
    ports: number[];
    rootPublicKey: string;
  };

  // Environment
  environment: {
    production: boolean;
    sandbox: boolean;
    configured: boolean;
  };
};

export async function GET(request: NextRequest): Promise<NextResponse<PiIntegrationStatus>> {
  const hasApiKey = !!process.env.PI_API_KEY;
  const hasTestnetApiKey = !!(process.env.PI_TESTNET_API_KEY || process.env.PI_API_KEY);
  const hasInternalKey = !!process.env.PI_INTERNAL_API_KEY;
  const isProduction = process.env.NODE_ENV === "production";
  const hostname = (request.headers.get("host") || "").toLowerCase().split(":")[0];
  const isSandbox =
    hostname.endsWith(".pinet.com") ||
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    process.env.NEXT_PUBLIC_PI_SANDBOX === "true";

  const status: PiIntegrationStatus = {
    status: hasApiKey ? "operational" : "degraded",
    timestamp: new Date().toISOString(),
    version: "1.0.6",

    sdk: {
      available: true,
      version: "2.0",
      sandbox: isSandbox,
    },

    api: {
      approve: hasApiKey,
      complete: hasApiKey,
      value: true,
      webhooks: !!process.env.PI_WEBHOOK_SECRET,
    },

    payments: {
      enabled: hasTestnetApiKey,
      minAmount: 0.0000001,
      maxAmount: 10,
      internalMultiplier: Number.parseFloat(
        process.env.INTERNAL_PI_MULTIPLIER || "1.5"
      ),
      externalMultiplier: Number.parseFloat(
        process.env.EXTERNAL_PI_MULTIPLIER || "1.0"
      ),
      stellarSettlement: !!process.env.STELLAR_PAYMENT_ACCOUNT,
    },

    integrations: {
      cloudflare: true, // Cloudflare Tunnel — permanent deployment at triumphsynergy.com
      stellar: !!process.env.STELLAR_HORIZON_URL,
      supabase: !!process.env.SUPABASE_URL,
    },

    nodes: getPiNodeSummary(),

    environment: {
      production: isProduction,
      sandbox: isSandbox,
      configured: hasApiKey && hasInternalKey,
    },
  };

  return NextResponse.json(status);
}
