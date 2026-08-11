import { NextResponse } from "next/server";

/** Liveness probe used by GoodAgent actionorder-player skill. */
export async function GET() {
  return NextResponse.json({ online: 1, service: "action-order" });
}
