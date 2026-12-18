import Link from "next/link";
import { ARTIST_NAME } from "@/components/SiteHeader";
import { getSession } from "@/lib/auth";
import { APP_VERSION } from "@/lib/version";
import s from "./footer.module.css";

/** The front door's footer: her name, a quiet way to log in, the version. */
export async function DoorFooter() {
  const session = await getSession();
  return (
    <footer className={s.foot}>
      <span className={s.main}>
        © {new Date().getFullYear()} {ARTIST_NAME}
        {!session && (
          <>
            {" · "}
            <Link href="/login" className={s.link}>
              כניסה
            </Link>
          </>
        )}
      </span>
      <span className={s.version} dir="ltr" title="גרסה">
        {APP_VERSION}
      </span>
    </footer>
  );
}
