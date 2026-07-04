import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Next 16 nennt middleware.ts → proxy.ts um (Konvention, kein optionales
 * Rename). Zwei Schichten hier drin:
 *
 * 1. Clerk-Auth für alles außer öffentlichen Routen.
 * 2. Optionaler Basic-Auth-Gate für Preview/Staging-Deployments —
 *    fail-closed: wenn BASIC_AUTH_* in einer Vercel-Preview-Umgebung
 *    fehlt, wird mit 503 blockiert statt versehentlich offen zu bleiben.
 *    Lokal (kein VERCEL_ENV) ohne Credentials: Pass-through.
 */

const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/cron(.*)", // Cron-Routen validieren sich selbst über CRON_SECRET
]);

function checkBasicAuth(request: NextRequest): NextResponse | null {
  const user = process.env.BASIC_AUTH_USER;
  const pass = process.env.BASIC_AUTH_PASSWORD;
  const isPreview = process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production";

  if (!user || !pass) {
    if (isPreview) {
      // Fail-closed: Preview ohne konfigurierte Basic-Auth-Credentials
      // soll NICHT offen erreichbar sein.
      return new NextResponse("Basic Auth nicht konfiguriert", { status: 503 });
    }
    return null; // lokal ohne Credentials: durchlassen
  }

  const authHeader = request.headers.get("authorization");
  const expected = "Basic " + Buffer.from(`${user}:${pass}`).toString("base64");

  if (authHeader === expected) return null;

  return new NextResponse("Auth required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Secure Area"' },
  });
}

export default clerkMiddleware(async (auth, request) => {
  const basicAuthResponse = checkBasicAuth(request);
  if (basicAuthResponse) return basicAuthResponse;

  if (!isPublicRoute(request)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
