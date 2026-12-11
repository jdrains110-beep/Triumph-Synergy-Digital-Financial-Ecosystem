import { NextResponse } from "next/server";

const NANO_SAIB_URL =
  process.env.NANO_SAIB_URL ?? "http://saib-v10-trading-engine:8201";
const PI_BRIDGE_URL =
  process.env.PI_NODE_BRIDGE_URL ?? "http://pi-blockchain-bridge:8092";
const PROMETHEUS_URL =
  process.env.PROMETHEUS_URL ?? "http://saib-prometheus-metrics:9090";

export const dynamic = "force-dynamic";

async function fetchJson(url: string, timeoutMs = 8_000) {
  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function queryProm(expr: string): Promise<number> {
  const encoded = encodeURIComponent(expr);
  const payload = await fetchJson(
    `${PROMETHEUS_URL}/api/v1/query?query=${encoded}`,
  );
  const raw = payload?.data?.result?.[0]?.value?.[1];
  const value = Number(raw);
  return Number.isFinite(value) ? value : 0;
}

export async function GET() {
  const [saibHealth, bridgeStatus, testnetLedger, promConnected, promReconnects, promFailovers] =
    await Promise.all([
      fetchJson(`${NANO_SAIB_URL}/health`),
      fetchJson(`${PI_BRIDGE_URL}/bridge/status`),
      fetchJson("https://api.testnet.minepi.com/ledgers?order=desc&limit=1"),
      queryProm('quantum_backbone_connected'),
      queryProm('quantum_backbone_reconnects_total'),
      queryProm('quantum_backbone_failovers_total'),
    ]);

  const latestTestnetLedger =
    testnetLedger?._embedded?.records?.[0] ?? null;
  const piBridge = bridgeStatus?.pi_node ?? null;
  const bridge = bridgeStatus?.bridge ?? null;

  const connected =
    !!saibHealth &&
    (!!piBridge?.reachable || !!latestTestnetLedger);
  const reconnects =
    promReconnects +
    (bridgeStatus ? 0 : 1);
  const failovers =
    promFailovers +
    (piBridge?.reachable ? 0 : latestTestnetLedger ? 1 : 0);

  const status = {
    state: connected ? "CONNECTED" : "DISCONNECTED",
    connected,
    reconnects,
    failovers,
    sources: {
      quantum_v10: !!saibHealth,
      pi_bridge: !!bridgeStatus,
      testnet_horizon: !!latestTestnetLedger,
    },
    public_node_key:
      process.env.PI_NODE_PUBLIC_KEY ??
      "GCCPZMYGK77HEI7OIXTTZP4VVS4MADQLNOGOL2UXL2IHTTRXM2BTI5WJ",
    pi_node: {
      reachable: !!piBridge?.reachable,
      active_horizon_url:
        piBridge?.url ??
        "https://api.testnet.minepi.com",
      ledger_sequence:
        piBridge?.ledger_sequence ??
        Number(latestTestnetLedger?.sequence ?? 0),
      ledger_hash:
        piBridge?.ledger_hash ??
        latestTestnetLedger?.hash ??
        null,
      ledger_closed_at:
        piBridge?.ledger_closed_at ??
        latestTestnetLedger?.closed_at ??
        null,
      sync_lag_seconds: bridge?.sync_lag_seconds ?? null,
    },
    quantum: {
      service: !!saibHealth ? "saib-v10" : "fallback",
      version: saibHealth?.version ?? null,
      uptime_s: saibHealth?.uptime_s ?? null,
      kill_switch:
        saibHealth?.enforcer?.global_kill_active === true,
    },
  };

  return NextResponse.json({
    ok: connected,
    data: {
      status,
      metrics: {
        connected: connected ? 1 : 0,
        reconnects,
        failovers,
      },
      refreshedAt: new Date().toISOString(),
    },
  }, {
    status: connected ? 200 : 503,
  });
}
