import { db, requireAdmin } from "@/lib/server/admin/session";
import { when } from "../../format";
import { ActionForm } from "../../ui";
import { cancelInvite, inviteAdmin, resetAdmin, setDisabled, setRole } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Team" };

type AdminRow = {
  id: number;
  email: string;
  name: string;
  role: "owner" | "helper";
  disabled_at: Date | null;
  last_login_at: Date | null;
  ready: boolean;
};
type InviteRow = { id: number; email: string; name: string; role: string; expires_at: Date };

export default async function Team() {
  const me = await requireAdmin("owner");
  const { admins, invites } = await db(async (c) => ({
    admins: (
      await c.query<AdminRow>(
        `SELECT id, email, name, role, disabled_at, last_login_at, password_hash IS NOT NULL AS ready
           FROM admins ORDER BY disabled_at IS NOT NULL, role, name`,
      )
    ).rows,
    invites: (
      await c.query<InviteRow>(
        `SELECT id, email, name, role, expires_at FROM admin_invites
          WHERE used_at IS NULL AND expires_at > now() ORDER BY created_at DESC`,
      )
    ).rows,
  }));

  return (
    <>
      <h1>Team</h1>
      <p className="adm-hint">
        <strong>Owners</strong> can do everything. <strong>Helpers</strong> see and change orders and messages, and see
        the dashboard; they cannot manage the team, download orders or delete buyers&apos; details.
      </p>
      <section className="adm-card">
        <h2>People</h2>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Last sign in</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {admins.map((a) => (
                <tr key={a.id} className={a.disabled_at ? "adm-off" : undefined}>
                  <td data-label="Name">
                    {a.name}
                    {a.id === me.id ? " (you)" : ""}
                    {a.disabled_at ? " · off" : ""}
                  </td>
                  <td data-label="Email">{a.email}</td>
                  <td data-label="Role">
                    <ActionForm action={setRole} submit="Change" className="adm-form adm-form--inline">
                      <input type="hidden" name="id" value={a.id} />
                      <select name="role" defaultValue={a.role} aria-label={`Role of ${a.name}`}>
                        <option value="helper">Helper</option>
                        <option value="owner">Owner</option>
                      </select>
                    </ActionForm>
                  </td>
                  <td data-label="Last sign in">{when(a.last_login_at)}</td>
                  <td data-label="">
                    <div className="adm-row">
                      {a.disabled_at ? null : (
                        <ActionForm action={resetAdmin} submit="New setup link" className="adm-form adm-form--inline">
                          <input type="hidden" name="id" value={a.id} />
                        </ActionForm>
                      )}
                      {a.id === me.id ? null : (
                        <ActionForm
                          action={setDisabled}
                          submit={a.disabled_at ? "Turn on" : "Turn off"}
                          danger={!a.disabled_at}
                          confirm={a.disabled_at ? undefined : `Turn off ${a.name}'s account? They are signed out at once.`}
                          className="adm-form adm-form--inline"
                        >
                          <input type="hidden" name="id" value={a.id} />
                          <input type="hidden" name="off" value={a.disabled_at ? "0" : "1"} />
                        </ActionForm>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="adm-card adm-card--narrow">
        <h2>Invite someone</h2>
        <ActionForm action={inviteAdmin} submit="Make invitation" reset>
          <label className="adm-field">
            <span>Their email</span>
            <input name="email" type="email" required maxLength={200} />
          </label>
          <label className="adm-field">
            <span>Their name</span>
            <input name="name" required maxLength={40} />
          </label>
          <label className="adm-field">
            <span>Role</span>
            <select name="role" defaultValue="helper">
              <option value="helper">Helper</option>
              <option value="owner">Owner</option>
            </select>
          </label>
        </ActionForm>
      </section>

      {invites.length ? (
        <section className="adm-card">
          <h2>Links not used yet</h2>
          <ul className="adm-history">
            {invites.map((i) => (
              <li key={i.id}>
                {i.name} ({i.email}, {i.role}), until {when(i.expires_at)}
                <ActionForm action={cancelInvite} submit="Cancel link" className="adm-form adm-form--inline">
                  <input type="hidden" name="id" value={i.id} />
                </ActionForm>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
