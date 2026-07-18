import { NextResponse } from "next/server";
import { processSlaBreaches } from "@/lib/sla";

/* Scheduled by Vercel Cron (see vercel.json). Marks overdue SLA timers as
   breached, fires reminders, and applies escalation. Protected by CRON_SECRET
   so it cannot be triggered by the public. */
export async function GET(request: Request) {
  // Fail closed: no secret configured means no one can trigger this.
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const processed = await processSlaBreaches(new Date());
  return NextResponse.json({ ok: true, processed });
}
