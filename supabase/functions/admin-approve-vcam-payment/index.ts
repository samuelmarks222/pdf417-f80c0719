import { authenticatedUser, jsonResponse, preflight, serviceClient } from "../_shared/http.ts";

Deno.serve(async (request: Request) => {
  const options = preflight(request);
  if (options) return options;
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const user = await authenticatedUser(request);
  if (!user) return jsonResponse({ error: "Authentication required." }, 401);

  let body: { paymentId?: string };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid request body." }, 400);
  }
  if (!body.paymentId) return jsonResponse({ error: "Payment ID is required." }, 400);

  const client = serviceClient();
  const { data: profile, error: profileError } = await client
    .from("credit_profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) return jsonResponse({ error: "Could not verify administrator access." }, 500);
  if (!profile?.is_admin) return jsonResponse({ error: "Administrator access required." }, 403);

  const { data, error } = await client.rpc("admin_approve_vcam_payment", {
    p_payment_id: body.paymentId,
    p_admin_id: user.id,
  });
  if (error) {
    console.error("Could not approve VCAM PRO payment:", error.message);
    return jsonResponse({ error: error.message }, 409);
  }

  return jsonResponse(data);
});
