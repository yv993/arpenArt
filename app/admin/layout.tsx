import type { Metadata } from "next";
import "./admin.css";

// The admin panel sits inside the shop's root layout; admin.css hides the
// shop footer and sets its own plain look while `.adm` is on the page.
export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · ArpenArt admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="adm">{children}</div>;
}
