import { db, schema } from "@/lib/db";

export type DeploymentScope =
  | "triumphsynergy-com"
  | "solohost"
  | "replit"
  | "local"
  | "unknown";

export function resolveDeploymentScope(host: string): DeploymentScope {
  const hostname = host.toLowerCase().split(":")[0];
  if (hostname === "triumphsynergy.com" || hostname === "www.triumphsynergy.com") {
    return "triumphsynergy-com";
  }
  if (hostname === "solohost.pinet.com" || hostname.includes("solohost")) {
    return "solohost";
  }
  if (hostname.endsWith(".replit.app") || hostname.endsWith(".repl.co")) {
    return "replit";
  }
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return "local";
  }
  return "unknown";
}

export async function persistSaibMlInteraction(input: {
  requestHost: string;
  actorId: string;
  message: string;
  reply: string;
  source: string;
  region?: string;
  language?: string;
  context?: Record<string, unknown>;
}) {
  if (
    !process.env.DATABASE_URL &&
    !process.env.SUPABASE_DB_URL &&
    !process.env.POSTGRES_URL
  ) {
    return { persisted: false, reason: "DATABASE_URL not configured" };
  }

  try {
    await db.insert(schema.saibMlInteraction).values({
      deployment: resolveDeploymentScope(input.requestHost),
      host: input.requestHost.toLowerCase().split(":")[0],
      actorId: input.actorId,
      message: input.message,
      reply: input.reply,
      source: input.source,
      region: input.region,
      language: input.language,
      context: input.context ?? {},
    });
    return { persisted: true };
  } catch (error) {
    console.error("[SAIB ML] Failed to persist interaction:", error);
    return { persisted: false, reason: "database write failed" };
  }
}
