import { DoorFooter } from "@/components/door/DoorFooter";
import { Windows } from "@/components/door/Windows";
import { doorPlates } from "@/lib/doorPlates";

/**
 * The front door.
 *
 * The gallery is a whole archive; opening straight onto it gives a visitor
 * nowhere to stand. This is the pause before that: her name, one way in, and
 * four quiet windows onto her work.
 *
 * Never prerendered, for the same two reasons every public page is dynamic:
 * the session is read here (in the footer), and a prerender would run its
 * queries at BUILD time, where there is no database. It also means the
 * paintings are re-drawn per visit.
 */
export const dynamic = "force-dynamic";

export default function Landing() {
  return <Windows plates={doorPlates(20, "plain")} footer={<DoorFooter />} />;
}
