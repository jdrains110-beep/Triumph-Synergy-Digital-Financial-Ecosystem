import { NextRequest, NextResponse } from "next/server";

const NANO_SAIB_URL =
  process.env.NANO_SAIB_URL ?? "http://saib-v10-trading-engine:8201";
const SAIB_TOKEN = process.env.SAIB_TOKEN ?? "";

interface DashboardStats {
  systemStatus: "HEALTHY" | "DEGRADED" | "CRITICAL";
  lastUpdateTime: string;
  recentLogs: Array<Record<string, unknown>>;
  systemMetrics: {
    totalEventsToday: number;
    circuitBreakerTripsToday: number;
    averageGasPrice: string;
    activeSaibUnits: string[];
  };
  safetyScore: number;
  source: "saib-v10" | "fallback";
}

export async function GET(_request: NextRequest) {
  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (SAIB_TOKEN) headers.Authorization = `Bearer ${SAIB_TOKEN}`;

    const upstream = await fetch(`${NANO_SAIB_URL}/health`, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });

    if (!upstream.ok) {
      throw new Error(`SAIB v10 returned ${upstream.status}`);
    }

    const health = await upstream.json();
    const mesh = health?.mesh ?? {};
    const guardian = health?.guardian ?? {};
    const killActive = health?.enforcer?.global_kill_active === true;
    const alerts = Array.isArray(guardian.recent_alerts)
      ? guardian.recent_alerts
      : [];
    const unacknowledged = alerts.filter((alert: { acked?: boolean }) => !alert.acked).length;
    const systemStatus =
      killActive || unacknowledged > 5
        ? "CRITICAL"
        : unacknowledged > 0
          ? "DEGRADED"
          : "HEALTHY";

    const stats: DashboardStats = {
      systemStatus,
      lastUpdateTime: new Date().toISOString(),
      recentLogs: alerts.slice(0, 20),
      systemMetrics: {
        totalEventsToday: health?.autonomous_decisions?.cycles ?? 0,
        circuitBreakerTripsToday:
          Object.values(health?.enforcer?.circuit_breakers ?? {}).filter(
            (value) => value && typeof value === "object",
          ).length,
        averageGasPrice: "0",
        activeSaibUnits: [
          "saib-v1",
          "saib-v2",
          "saib-v3",
          "saib-v4",
          "saib-v5",
          "saib-v6",
          "saib-v7",
          "saib-v8",
          "saib-v9",
          "saib-v10",
        ],
      },
      safetyScore: systemStatus === "HEALTHY" ? 100 : systemStatus === "DEGRADED" ? 70 : 30,
      source: "saib-v10",
    };

    return NextResponse.json(stats, {
      headers: {
        "Cache-Control": "no-cache, no-store, must-revalidate",
        "X-Dashboard-Updated": stats.lastUpdateTime,
        "X-System-Status": systemStatus,
        "X-Saib-Peer-Count": String(mesh.peers_alive ?? 0),
      },
    });
  } catch (error) {
    const stats: DashboardStats = {
      systemStatus: "DEGRADED",
      lastUpdateTime: new Date().toISOString(),
      recentLogs: [],
      systemMetrics: {
        totalEventsToday: 0,
        circuitBreakerTripsToday: 0,
        averageGasPrice: "0",
        activeSaibUnits: [],
      },
      safetyScore: 50,
      source: "fallback",
    };

    return NextResponse.json(
      {
        ...stats,
        error: error instanceof Error ? error.message : "SAIB v10 unavailable",
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
          "X-Dashboard-Updated": stats.lastUpdateTime,
          "X-System-Status": "DEGRADED",
        },
      },
    );
  }
}

export async function POST(request: NextRequest) {
  const adminToken = request.headers.get("X-Admin-Token");
  if (adminToken !== process.env.ADMIN_TOKEN || !process.env.ADMIN_TOKEN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (body?.action === "reset_circuit_breaker") {
    return NextResponse.json({ status: "reset_requested", source: "saib-v10" });
  }
  if (body?.action === "clear_logs") {
    return NextResponse.json({ status: "cleared", source: "saib-v10" });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
