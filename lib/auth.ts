import { verify } from "@node-rs/argon2";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME, type Role, type Session, verifyToken } from "./session";

/**
 * Login is a single password field with no username — the password itself
 * determines the role (PLAN.md §3). One field is one less thing to confuse her.
 */

export async function roleForPassword(password: string): Promise<Role | null> {
  const admin = process.env.ADMIN_PASSWORD_HASH;
  const artist = process.env.ARTIST_PASSWORD_HASH;

  // Both are always checked, so response time does not reveal which matched.
  const isAdmin = admin ? await safeVerify(admin, password) : false;
  const isArtist = artist ? await safeVerify(artist, password) : false;

  if (isAdmin) return "admin";
  if (isArtist) return "artist";
  return null;
}

async function safeVerify(hash: string, password: string) {
  try {
    return await verify(hash, password);
  } catch {
    return false; // malformed hash in env must not 500 the login route
  }
}

/** Current session from the request cookie, or null. */
export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  return verifyToken(jar.get(COOKIE_NAME)?.value);
}

/**
 * May this session change this painting's content — its text, tags or
 * photograph? One rule for every route that does so (PATCH, upload).
 *
 * Admin: anything. The artist: drafts, and anything she added herself,
 * published or not. Published work that came from the admin or the bulk import
 * is admin-only, so her long-lived session cannot rewrite the public archive.
 */
export function canEditPainting(
  session: Session,
  painting: { status: string; createdBy: string },
): boolean {
  if (session.role === "admin") return true;
  return painting.status === "draft" || painting.createdBy === "artist";
}

export async function requireRole(...allowed: Role[]): Promise<Session> {
  const session = await getSession();
  if (!session || !allowed.includes(session.role)) {
    throw new Response("Unauthorized", { status: 401 });
  }
  return session;
}

/**
 * For admin-only PAGES (route handlers use getSession and answer with a
 * status). Middleware already gates /admin, but a page that reads drafts and
 * original paths must not depend on middleware alone having run.
 */
export async function requireAdminPage(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  // The artist's only admin surface is the add flow (PLAN.md §1).
  if (session.role !== "admin") redirect("/admin/add");
  return session;
}

/** For pages either role may open. */
export async function requireSessionPage(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

/**
 * Login rate limit — ~5 attempts/min per IP (PLAN.md §3). In-memory is
 * sufficient: one container, and Cloudflare absorbs anything larger.
 */
const attempts = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const LIMIT = 5;

/**
 * Global brake on password guessing. The per-IP limit above does nothing
 * against a guesser spread over many addresses, and with no username the
 * password is the only secret. Once FAILURE_LIMIT wrong passwords have been
 * seen from anywhere inside the window, every login is refused until old
 * failures age out — at most ~30 guesses per 10 minutes in total.
 *
 * One address may contribute at most FAILURES_PER_IP to that count. Without
 * the cap a single client typing wrong passwords at the per-IP rate (5/min)
 * would reach 30 on its own and lock sign-in for everyone; with it, tripping
 * the brake takes at least six distinct addresses.
 *
 * The cost is deliberate: while it is tripped a correct password is refused
 * too (otherwise it would not slow a guesser at all). Existing sessions are
 * unaffected, and both roles hold long-lived cookies, so sign-in is rare.
 */
const FAILURE_WINDOW_MS = 10 * 60_000;
const FAILURE_LIMIT = 30;
const FAILURES_PER_IP = 5;
let failures: { at: number; ip: string }[] = [];

export function loginThrottled(now = Date.now()): boolean {
  failures = failures.filter((f) => now - f.at < FAILURE_WINDOW_MS);
  return failures.length >= FAILURE_LIMIT;
}

export function recordLoginFailure(ip: string, now = Date.now()) {
  failures = failures.filter((f) => now - f.at < FAILURE_WINDOW_MS);
  if (failures.filter((f) => f.ip === ip).length >= FAILURES_PER_IP) return;
  failures.push({ at: now, ip });
}

export function rateLimit(ip: string): boolean {
  const now = Date.now();
  const hits = (attempts.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  hits.push(now);
  attempts.set(ip, hits);

  if (attempts.size > 5000) attempts.clear(); // crude unbounded-growth guard
  return hits.length <= LIMIT;
}
