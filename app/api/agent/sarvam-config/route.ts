import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const orgId = process.env.SARVAM_ORG_ID?.trim() || "";
  const workspaceId = process.env.SARVAM_WORKSPACE_ID?.trim() || "";
  const appId = process.env.SARVAM_AGENT_ID?.trim() || "";

  if (!orgId || !appId) {
    return NextResponse.json(
      {
        error:
          "Sarvam Samvaad is not configured (missing SARVAM_ORG_ID or SARVAM_AGENT_ID)",
        code: "SARVAM_CONFIG_UNAVAILABLE",
      },
      { status: 503 }
    );
  }

  return NextResponse.json({
    org_id: orgId,
    workspace_id: workspaceId,
    app_id: appId,
  });
}