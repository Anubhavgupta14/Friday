import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { getSettings } from "@/lib/state";
import { diffDays, todayIn } from "@/lib/dates";
import { logout } from "@/app/actions";

export const dynamic = "force-dynamic";

const NAV = [
  { href: "/", label: "Today" },
  { href: "/plan", label: "Plan" },
  { href: "/hot", label: "Hot questions" },
  { href: "/settings", label: "Settings" },
];

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  await requireOwner();
  const s = await getSettings();
  const daysLeft = diffDays(s.targetDate, todayIn(s.timezone));
  return (
    <div className="mx-auto max-w-5xl px-4 pb-24 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 py-5">
        <Link href="/" className="flex items-baseline gap-3">
          <span className="eyebrow">Road to Google</span>
          <span className="meta">{daysLeft > 0 ? `${daysLeft} days to target` : "target date reached"}</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-1.5">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="btn btn-sm">
              {n.label}
            </Link>
          ))}
          <form action={logout}>
            <button className="btn btn-sm text-mute" title="Log out">
              ⎋
            </button>
          </form>
        </nav>
      </header>
      {children}
    </div>
  );
}
