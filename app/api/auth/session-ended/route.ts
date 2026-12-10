import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, REFRESH_COOKIE_NAME, getUserFromRequest } from "@/lib/auth";
import { isAccountActive } from "@/lib/session";

// Landing point when a page finds that the signed-in account was disabled or
// deleted while its access token was still valid. Server Components can't
// clear httpOnly cookies, so the (app) layout redirects here.
//
// GET is safe despite clearing cookies: it only does so when the account is
// genuinely inactive, so a cross-site link can't sign out an active user.
export async function GET(req: NextRequest) {
  const auth = await getUserFromRequest(req);
  if (auth && (await isAccountActive(auth.userId))) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  const response = NextResponse.redirect(new URL("/login", req.url));
  for (const name of [COOKIE_NAME, REFRESH_COOKIE_NAME]) {
    response.cookies.set(name, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
  return response;
}
