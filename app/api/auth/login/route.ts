import type { NextRequest } from "next/server";
import { loginThrottled, rateLimit, recordLoginFailure, roleForPassword } from "@/lib/auth";
import { authLog, describeRequest } from "@/lib/authLog";
import { COOKIE_NAME, cookieOptions, createToken, requestIsSecure } from "@/lib/session";

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";

  if (!rateLimit(ip)) {
    return Response.json({ error: "יותר מדי ניסיונות. נסו שוב בעוד דקה." }, { status: 429 });
  }

  // Checked before the password is looked at, so a tripped throttle costs no
  // argon2 work and tells a guesser nothing about the attempt.
  if (loginThrottled()) {
    authLog("login:throttled", { reason: "too many failed logins from all addresses" });
    return Response.json(
      { error: "יותר מדי ניסיונות כניסה שגויים. נסו שוב בעוד כמה דקות." },
      { status: 429, headers: { "Retry-After": "600" } },
    );
  }

  authLog("login:request", describeRequest(req));

  const body = (await req.json().catch(() => null)) as { password?: string } | null;
  const password = body?.password ?? "";
  if (!password) {
    return Response.json({ error: "צריך סיסמה." }, { status: 400 });
  }

  const role = await roleForPassword(password);
  if (!role) {
    // Deliberately does not say whether the password was close, or which role
    // it nearly matched.
    recordLoginFailure(ip);
    authLog("login:rejected", { reason: "no role matched this password" });
    return Response.json({ error: "סיסמה שגויה." }, { status: 401 });
  }

  const res = Response.json({ ok: true, role, next: role === "admin" ? "/admin" : "/admin/add" });
  const headers = new Headers(res.headers);
  const opts = cookieOptions(role, requestIsSecure(req));
  headers.append(
    "Set-Cookie",
    `${COOKIE_NAME}=${await createToken(role)}; Path=${opts.path}; Max-Age=${opts.maxAge}; SameSite=Lax; HttpOnly${
      opts.secure ? "; Secure" : ""
    }`,
  );

  authLog("login:accepted", {
    role,
    secureFlag: opts.secure,
    maxAge: opts.maxAge,
    setCookie: headers.get("set-cookie")?.replace(/=[^;]+/, "=<token>"),
  });

  return new Response(res.body, { status: res.status, headers });
}
