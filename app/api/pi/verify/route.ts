/**
 * Pi Network Domain Verification Endpoint
 * This endpoint proves domain ownership to Pi Network
 * Returns the correct domain for testnet or mainnet
 */

import { type NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const hostname = (request.headers.get("host") || "").toLowerCase().split(":")[0];
  const isSandbox =
    hostname.endsWith(".pinet.com") ||
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    (hostname === "triumphsynergy.com" ? false :
      process.env.NEXT_PUBLIC_PI_SANDBOX === "true" ||
      process.env.PI_NETWORK_MODE?.toLowerCase() === "testnet");
  const domain = isSandbox
    ? (process.env.PI_PUBLIC_TESTNET_DOMAIN || "triumphsynergyab2099.pinet.com")
    : (process.env.PI_PUBLIC_MAINNET_DOMAIN || "triumphsynergy.com");

  // Get the correct validation key
  const verificationToken = isSandbox
    ? process.env.PI_NETWORK_TESTNET_VALIDATION_KEY || ""
    : process.env.PI_NETWORK_MAINNET_VALIDATION_KEY || "";

  return NextResponse.json({
    domain,
    appId: process.env.NEXT_PUBLIC_PI_APP_ID || "",
    verification: verificationToken,
    network: isSandbox ? "testnet" : "mainnet",
    timestamp: new Date().toISOString(),
  });
}
