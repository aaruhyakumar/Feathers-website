import { NextResponse } from "next/server";
import { getServerSessionUser } from "@/lib/server/admin-gateway";

export async function GET() {
  const session = await getServerSessionUser();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json(session);
}
