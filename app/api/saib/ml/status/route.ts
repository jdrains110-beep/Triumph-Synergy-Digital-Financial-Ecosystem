import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { resolveDeploymentScope } from "@/lib/saib/ml-learning-store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const host = request.headers.get("host") ?? "unknown";
  const configured =
    !!process.env.DATABASE_URL ||
    !!process.env.SUPABASE_DB_URL ||
    !!process.env.POSTGRES_URL;

  if (!configured) {
    return NextResponse.json({
      ok: false,
      deployment: resolveDeploymentScope(host),
      database: "unconfigured",
      totalInteractions: 0,
    }, { status: 503 });
  }

  try {
    const result = await db.execute(sql`
      SELECT
        deployment,
        count(*)::int AS total,
        max(created_at) AS last_interaction
      FROM saib_ml_interaction
      GROUP BY deployment
      ORDER BY deployment
    `);
    return NextResponse.json({
      ok: true,
      deployment: resolveDeploymentScope(host),
      database: "connected",
      deployments: result,
    });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      deployment: resolveDeploymentScope(host),
      database: "error",
      error: error instanceof Error ? error.message : "Unknown database error",
    }, { status: 502 });
  }
}
