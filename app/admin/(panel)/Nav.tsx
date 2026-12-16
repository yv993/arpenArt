"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ALL = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/messages", label: "Messages" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/team", label: "Team", owner: true },
  { href: "/admin/activity", label: "Activity", owner: true },
  { href: "/admin/account", label: "My account" },
];

export default function Nav({ owner }: { owner: boolean }) {
  const path = usePathname();
  return (
    <nav className="adm-nav" aria-label="Admin">
      {ALL.filter((l) => owner || !l.owner).map((l) => {
        const on = l.href === "/admin" ? path === "/admin" : path.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined}>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
