import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/auth";
import { loadState } from "@/lib/state";
import { refreshHot } from "@/lib/hot";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  if (!isCronRequest(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const st = await loadState();
  const results = await refreshHot(st.settings.hotCompanies, st.settings.hotLookbackDays, st.today);
  return NextResponse.json({ ok: true, results });
}
