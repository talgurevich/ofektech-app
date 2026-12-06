import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  // Allow auth callback and login page without authentication
  if (
    request.nextUrl.pathname.startsWith("/auth/callback") ||
    request.nextUrl.pathname === "/login" ||
    request.nextUrl.pathname === "/not-registered" ||
    request.nextUrl.pathname.startsWith("/manual") ||
    request.nextUrl.pathname === "/terms" ||
    request.nextUrl.pathname === "/privacy" ||
    request.nextUrl.pathname === "/api/check-email" ||
    request.nextUrl.pathname === "/api/login-event" ||
    request.nextUrl.pathname.startsWith("/pre-demo") ||
    request.nextUrl.pathname === "/api/pre-demo-feedback" ||
    request.nextUrl.pathname.startsWith("/demo-day-judges") ||
    request.nextUrl.pathname === "/api/demo-day-judges" ||
    request.nextUrl.pathname === "/demoday-2026" ||
    // Gated by its own shared passcode, not a portal login.
    request.nextUrl.pathname.startsWith("/candidates-filtering")
  ) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  try {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            );
            supabaseResponse = NextResponse.next({ request });
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options)
            );
          },
        },
      }
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Redirect unauthenticated users to login
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      return NextResponse.redirect(url);
    }

    return supabaseResponse;
  } catch {
    // If Supabase is unreachable, redirect to login
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
}
