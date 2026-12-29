import { NextResponse } from "next/server";
import { DATA_MODE_COOKIE, parseDataMode, type DataMode } from "@/lib/data-mode";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const mode = parseDataMode(typeof body?.mode === "string" ? body.mode : undefined);

    const res = NextResponse.json({ mode });
    // Persist the mode cookie so Server Components / Route Handlers see it.
    res.headers.append(
      "Set-Cookie",
      `${DATA_MODE_COOKIE}=${mode}; Path=/; SameSite=Lax; Max-Age=31536000`
    );
    return res;
  } catch {
    return NextResponse.json({ error: "Failed to set data mode" }, { status: 500 });
  }
}

export const dynamic = "force-dynamic";

// Referenced for clarity; parseDataMode keeps the value type-safe.
export type { DataMode };
