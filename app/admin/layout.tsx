import { requireSessionPage } from "@/lib/auth";

/**
 * Backstop for everything under /admin: no session, no render.
 *
 * Middleware gates these routes first, but it is a separate mechanism that can
 * be skipped by a matcher mistake or a framework bug, and the pages below read
 * drafts and original image paths. A layout cannot see the pathname, so the
 * finer rule — everything except /admin/add is admin-only — lives in each page
 * as requireAdminPage(); this only guarantees that nothing here renders for an
 * anonymous visitor, including pages added later.
 */
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireSessionPage();
  return children;
}
