import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { canManageStaff, CreateStaffSchema } from "./staffRules.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) return json({ error: "Please sign in to create staff accounts." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey) return json({ error: "The account service is not configured." }, 503);

    // Check the caller with their own JWT and permissions before using elevated access.
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: { user }, error: userError } = await callerClient.auth.getUser();
    if (userError || !user) return json({ error: "Your session has expired. Please sign in again." }, 401);

    const { data: roleRows, error: roleCheckError } = await callerClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);
    if (roleCheckError) return json({ error: "Your permissions could not be verified." }, 500);
    if (!canManageStaff(roleRows)) {
      return json({ error: "Only admins and owners can create staff accounts." }, 403);
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return json({ error: "Enter the staff account details and try again." }, 400);
    }
    const parsed = CreateStaffSchema.safeParse(body);
    if (!parsed.success) {
      return json({ error: "Please check the account details.", fields: parsed.error.flatten().fieldErrors }, 400);
    }
    if (!serviceRoleKey) return json({ error: "The secure account service is not configured." }, 503);

    const { full_name, email, password, phone, role } = parsed.data;
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: created, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name, phone },
    });
    if (createError || !created.user) {
      const duplicate = createError?.message?.toLowerCase().includes("already") ?? false;
      return json({
        error: duplicate
          ? "An account with this email already exists. Use a different email or edit the existing staff member."
          : createError?.message || "The staff account could not be created.",
      }, duplicate ? 409 : 400);
    }

    const userId = created.user.id;
    const rollback = async () => {
      await adminClient.auth.admin.deleteUser(userId).catch(() => undefined);
    };

    // Upsert also covers projects where the profile trigger is disabled.
    const { error: profileError } = await adminClient.from("profiles").upsert({
      user_id: userId,
      full_name,
      phone: phone || null,
    }, { onConflict: "user_id" });
    if (profileError) {
      await rollback();
      return json({ error: "The account was not completed. Please try again." }, 500);
    }

    const { error: roleError } = await adminClient.from("user_roles").insert({ user_id: userId, role });
    if (roleError) {
      await rollback();
      return json({ error: "The account was not completed. Please try again." }, 500);
    }

    // Keep a non-sensitive record of who created the account. Never log the password.
    await adminClient.from("audit_logs").insert({
      user_id: user.id,
      user_name: user.email ?? "Unknown",
      section: "users",
      action: "create_staff_account",
      summary: `Created ${email} with the ${role} role`,
      changes: { full_name, email, phone: phone || null, role },
    }).then(() => undefined).catch(() => undefined);

    return json({
      user: { id: userId, email, full_name, phone, role },
      message: "Staff account created. No sign-up email was sent.",
    }, 201);
  } catch (error) {
    console.error("create-staff-account failed", error instanceof Error ? error.message : "Unknown error");
    return json({ error: "The staff account could not be created. Please try again." }, 500);
  }
});
