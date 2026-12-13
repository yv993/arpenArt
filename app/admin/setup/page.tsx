import Link from "next/link";
import qrcode from "qrcode-generator";
import { newTotpKey, otpauthUri, seal } from "@/lib/server/admin/crypto";
import { findInvite, setupPurpose } from "@/lib/server/admin/invites";
import { adminOn, db } from "@/lib/server/admin/session";
import SetupForm from "./SetupForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set up your account" };

/** the key in groups of four, easier to type into an app by hand */
const grouped = (key: string) => key.match(/.{1,4}/g)?.join(" ") ?? key;

export default async function Setup({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  if (!(await adminOn())) {
    return (
      <div className="adm-card adm-card--narrow">
        <h1>Admin</h1>
        <p>The admin panel is not set up on this server yet.</p>
      </div>
    );
  }
  const token = String((await searchParams).token ?? "");
  const invite = await db((c) => findInvite(c, token));
  if (!invite) {
    return (
      <div className="adm-card adm-card--narrow">
        <h1>This link does not work</h1>
        <p>It has expired (links last 48 hours) or it was already used. Ask the owner for a new one.</p>
        <p>
          <Link href="/admin/login">Go to sign in</Link>
        </p>
      </div>
    );
  }

  // a fresh key on every load; it is saved only when a code made from it is
  // typed back, so an abandoned page leaves nothing behind
  const key = newTotpKey();
  const sealed = await seal(key, setupPurpose(invite.id));
  const qr = qrcode(0, "M");
  qr.addData(otpauthUri(invite.email, key));
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });

  return (
    <div className="adm-card adm-card--narrow">
      <h1>{invite.existing ? "Choose a new password" : `Welcome, ${invite.name}`}</h1>
      <p className="adm-hint">
        Account: <strong>{invite.email}</strong> ({invite.role === "owner" ? "owner" : "helper"})
      </p>
      <SetupForm token={token} sealedKey={sealed} name={invite.name} existing={invite.existing}>
        <ol className="adm-steps">
          <li>
            Install an authenticator app on your phone, like <strong>Google Authenticator</strong> or{" "}
            <strong>Microsoft Authenticator</strong>.
          </li>
          <li>
            In the app, add an account and scan this code:
            <div className="adm-qr" dangerouslySetInnerHTML={{ __html: svg }} />
            Can&apos;t scan? Choose &quot;enter a setup key&quot; and type: <code className="adm-key">{grouped(key)}</code>
          </li>
          <li>Write the 6-digit code the app now shows for ArpenArt.</li>
        </ol>
      </SetupForm>
    </div>
  );
}
