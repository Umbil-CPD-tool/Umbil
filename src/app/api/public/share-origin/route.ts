import { NextRequest, NextResponse } from "next/server";
import { firstPrivateIPv4 } from "@/lib/lanAddress";
import { isLocalHostname } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const host = req.headers.get("host") || "localhost:3000";
  const hostname = host.split(":")[0];
  const forwarded = req.headers.get("x-forwarded-proto");
  const proto = forwarded || req.nextUrl.protocol.replace(":", "") || "http";

  if (!isLocalHostname(hostname)) {
    return NextResponse.json({ origin: `${proto}://${host}` });
  }

  const port = host.includes(":") ? host.split(":")[1] : "";
  const lan = firstPrivateIPv4();
  const origin = lan ? `http://${lan}${port ? `:${port}` : ""}` : `http://${host}`;
  return NextResponse.json({ origin });
}
