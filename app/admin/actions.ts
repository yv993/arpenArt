"use server";

import { redirect } from "next/navigation";
import { clearSessionCookie, currentAdmin, db, logEvent } from "@/lib/server/admin/session";

export async function signOut(): Promise<void> {
  const me = await currentAdmin();
  if (me) {
    await db(async (c) => {
      await c.query("DELETE FROM admin_sessions WHERE id = $1", [me.sessionId]);
      if (me.full) await logEvent(c, me.id, "logout");
    });
  }
  await clearSessionCookie();
  redirect("/admin/login");
}
