// ============================================================================
// THE ORDER STATUS RULES. Pure, so the tests read them without a database;
// the server checks every change against them, whatever a form sends.
// ============================================================================

export const STATUSES = ["received", "confirmed", "paid", "sent", "collected", "done", "cancelled"] as const;
export type OrderStatus = (typeof STATUSES)[number];
export type Role = "owner" | "helper";

export const isStatus = (s: unknown): s is OrderStatus => typeof s === "string" && (STATUSES as readonly string[]).includes(s);

/** what a status may become next */
const NEXT: Record<OrderStatus, readonly OrderStatus[]> = {
  received: ["confirmed", "cancelled"],
  confirmed: ["paid", "cancelled"],
  paid: ["sent", "collected", "cancelled"],
  sent: ["done"],
  collected: ["done"],
  done: [],
  // reopening a cancelled order is the owner's call only (see nextStatuses)
  cancelled: ["received"],
};

export function nextStatuses(from: OrderStatus, role: Role): OrderStatus[] {
  if (from === "cancelled" && role !== "owner") return [];
  return [...NEXT[from]];
}

export const canMove = (from: OrderStatus, to: OrderStatus, role: Role) => nextStatuses(from, role).includes(to);

/** "pending" on the dashboard: not paid yet and not cancelled */
export const PENDING: readonly OrderStatus[] = ["received", "confirmed"];

/** orders whose money counts as income */
export const EARNING: readonly OrderStatus[] = ["paid", "sent", "collected", "done"];

/** the words the panel shows; the database keeps the short names */
export const STATUS_WORDS: Record<OrderStatus, string> = {
  received: "Waiting",
  confirmed: "Confirmed",
  paid: "Paid",
  sent: "Sent",
  collected: "Collected",
  done: "Done",
  cancelled: "Cancelled",
};

/** the button text for moving to a status */
export const MOVE_WORDS: Record<OrderStatus, string> = {
  received: "Reopen",
  confirmed: "Confirm order",
  paid: "Mark paid",
  sent: "Mark sent",
  collected: "Mark collected",
  done: "Mark done",
  cancelled: "Cancel order",
};
