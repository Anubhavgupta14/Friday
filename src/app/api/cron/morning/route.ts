import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/auth";
import { runMorningJob } from "@/lib/notify";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  if (!isCronRequest(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const log = await runMorningJob();
    return NextResponse.json({ ok: true, log });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
