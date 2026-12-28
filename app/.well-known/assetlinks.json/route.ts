import { NextResponse } from "next/server";
import { buildAssetLinks, parseCertFingerprints } from "@/lib/androidApp";

// Read on each request, so a new certificate doesn't depend on build-time caching.
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(buildAssetLinks(parseCertFingerprints(process.env.ANDROID_CERT_SHA256)));
}
