import { z } from "npm:zod@3.25.76";

export const STAFF_ROLES = ["admin", "owner", "manager", "cashier", "user"] as const;

export const CreateStaffSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255).transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(72),
  phone: z.string().trim().max(30).optional().default(""),
  role: z.enum(STAFF_ROLES),
}).strict();

export function canManageStaff(roleRows: Array<{ role: string }> | null): boolean {
  return (roleRows ?? []).some(({ role }) => role === "admin" || role === "owner");
}
