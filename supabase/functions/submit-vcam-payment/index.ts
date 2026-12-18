import { authenticatedUser, jsonResponse, preflight, serviceClient } from "../_shared/http.ts";

Deno.serve(async (request: Request) => {
  const options = preflight(request);
  if (options) return options;
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const user = await authenticatedUser(request);
  if (!user) return jsonResponse({ error: "Sign in to submit your transaction hash." }, 401);

  let body: { paymentId?: string; transactionHash?: string };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid request body." }, 400);
  }

  const paymentId = body.paymentId?.trim();
  const transactionHash = body.transactionHash?.trim();
  if (!paymentId || !transactionHash || !/^[A-Za-z0-9_-]{16,160}$/.test(transactionHash)) {
    return jsonResponse({ error: "Enter a valid blockchain transaction hash." }, 400);
  }

  const client = serviceClient();
  const { data: updated, error } = await client
    .from("vcam_payments")
    .update({ provider_reference: transactionHash, updated_at: new Date().toISOString() })
    .eq("id", paymentId)
    .eq("user_id", user.id)
    .eq("status", "pending")
    .is("provider_reference", null)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") return jsonResponse({ error: "That transaction hash has already been submitted." }, 409);
    console.error("Could not save VCAM PRO transaction hash:", error.message);
    return jsonResponse({ error: "Could not submit the transaction hash. Please try again." }, 500);
  }
  if (!updated) return jsonResponse({ error: "Payment not found, no longer pending, or already has a transaction hash." }, 409);

  return jsonResponse({ status: "pending" });
});
