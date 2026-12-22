import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { canManageStaff, CreateStaffSchema } from "./staffRules.ts";

Deno.test("only admins and owners can create staff accounts", () => {
  assert(canManageStaff([{ role: "admin" }]));
  assert(canManageStaff([{ role: "owner" }]));
  assertEquals(canManageStaff([{ role: "manager" }]), false);
  assertEquals(canManageStaff([{ role: "cashier" }]), false);
  assertEquals(canManageStaff([{ role: "user" }]), false);
  assertEquals(canManageStaff([]), false);
  assertEquals(canManageStaff(null), false);
});

Deno.test("valid staff details are normalized", () => {
  const result = CreateStaffSchema.parse({
    full_name: "  Kevlla Cashier  ",
    email: "  KEV@GMAIL.COM ",
    password: "SecurePass123",
    phone: " 0788000000 ",
    role: "cashier",
  });

  assertEquals(result.full_name, "Kevlla Cashier");
  assertEquals(result.email, "kev@gmail.com");
  assertEquals(result.phone, "0788000000");
});

Deno.test("weak passwords and unknown roles are rejected", () => {
  const base = {
    full_name: "Kevlla Cashier",
    email: "kev@gmail.com",
    phone: "",
    role: "cashier",
  };

  assertEquals(CreateStaffSchema.safeParse({ ...base, password: "short" }).success, false);
  assertEquals(CreateStaffSchema.safeParse({ ...base, password: "SecurePass123", role: "superuser" }).success, false);
});
