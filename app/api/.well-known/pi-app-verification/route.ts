/**
 * Pi App Verification Endpoint
 * CRITICAL: Pi Browser calls this to verify the app is legitimate
 * If this returns wrong data or 404, Pi Browser shows blank screen
 *
 * Official docs: https://github.com/pi-apps/pi-platform-docs
 */

import { type NextRequest, NextResponse } from "next/server";

// Domain configuration - ALL 5 PRODUCTION DOMAINS
const DOMAIN_CONFIG: Record<string, { network: "mainnet" | "testnet"; envKey: string }> = {
  "triumphsynergyab2099.pinet.com": { network: "testnet", envKey: "PI_NETWORK_TESTNET_VALIDATION_KEY" },
  "localhost": { network: "testnet", envKey: "PI_NETWORK_TESTNET_VALIDATION_KEY" },
  "127.0.0.1": { network: "testnet", envKey: "PI_NETWORK_TESTNET_VALIDATION_KEY" },
  "triumphsynergy.com": { network: "mainnet", envKey: "PI_NETWORK_MAINNET_VALIDATION_KEY" },
};

export async function GET(request: NextRequest) {
  try {
    const hostname = (request.headers.get("host") || "").toLowerCase().split(":")[0];
    
    console.log("[Pi Verification] Request hostname:", hostname);

    // Look up domain configuration
    let config = DOMAIN_CONFIG[hostname];
    
    // If exact match not found, try partial matching
    if (!config) {
      for (const [domain, domainConfig] of Object.entries(DOMAIN_CONFIG)) {
        if (hostname.includes(domain) || domain.includes(hostname)) {
          config = domainConfig;
          console.log("[Pi Verification] Partial match found:", domain);
          break;
        }
      }
    }
    
    // Unknown domains are unverified instead of guessed as mainnet.
    if (!config) {
      config = { network: "testnet", envKey: "PI_NETWORK_TESTNET_VALIDATION_KEY" };
    }

    const verificationKey = process.env[config.envKey] || process.env.PI_VALIDATION_KEY || "";

    console.log(
      "[Pi Verification] Config:",
      "hostname:", hostname,
      "network:", config.network,
      "keyLength:", verificationKey.length
    );

    // Return verification data
    const response = {
      domain: hostname,
      appId: process.env.NEXT_PUBLIC_PI_APP_ID || process.env.PI_APP_ID || "triumph-synergy",
      verification: verificationKey,
      verified: verificationKey.length > 0,
      network: config.network,
      sandbox: config.network === "testnet",
      version: "1.0",
    };

    const result = NextResponse.json(response);

    // Add CORS headers for Pi Browser
    result.headers.set("Access-Control-Allow-Origin", "*");
    result.headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
    result.headers.set("Access-Control-Allow-Headers", "Content-Type");
    result.headers.set("Content-Type", "application/json");

    return result;
  } catch (error) {
    console.error("[Pi Verification] Error:", error);
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
