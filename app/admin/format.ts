// How the panel writes money and dates: dram with thousands commas, and the
// shop's own clock (Asia/Yerevan), whatever zone the server runs in.

const TZ = "Asia/Yerevan";

export const dram = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${n.toLocaleString("en-US")} AMD`);

const dt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const d = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short" });

export const when = (v: Date | string | null | undefined) => (v ? dt.format(new Date(v)) : "—");
export const day = (v: Date | string) => d.format(new Date(v));

/** a link the panel may render: http(s) or a path on this site, else null */
export const safeUrl = (u: string | null | undefined) =>
  u && (/^https?:\/\//i.test(u) || (u.startsWith("/") && !u.startsWith("//"))) ? u : null;
