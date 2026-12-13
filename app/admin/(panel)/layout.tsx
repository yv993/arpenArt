import { requireAdmin } from "@/lib/server/admin/session";
import { signOut } from "../actions";
import { Flash, ReadyButton } from "../ui";
import Nav from "./Nav";

export const dynamic = "force-dynamic";

// Every page under here checks the session again itself: this layout's check
// does not guard server actions, and layouts are not re-run on every
// navigation.
export default async function Panel({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  return (
    <>
      <header className="adm-top">
        <a className="adm-top__brand" href="/admin">
          ArpenArt <span>admin</span>
        </a>
        <Nav owner={me.role === "owner"} />
        <form action={signOut} className="adm-top__me">
          <span title={me.email}>{me.name}</span>
          <ReadyButton>Sign out</ReadyButton>
        </form>
      </header>
      <div className="adm-page">
        <Flash />
        {children}
      </div>
    </>
  );
}
