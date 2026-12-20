import { authenticatedUser, jsonResponse, preflight, serviceClient } from "../_shared/http.ts";
import { randomHex, sha256Hex } from "../_shared/vcam.ts";

Deno.serve(async (request: Request) => {
  const options = preflight(request);
  if (options) return options;
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const user = await authenticatedUser(request);
  if (!user) return jsonResponse({ error: "Sign in to activate VCAM PRO." }, 401);

  const client = serviceClient();
  const { data: license, error: licenseError } = await client
    .from("vcam_licenses")
    .select("expires_at")
    .eq("user_id", user.id)
    .gt("expires_at", new Date().toISOString())
    .order("expires_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (licenseError) return jsonResponse({ error: "Could not verify your VCAM PRO license." }, 500);
  if (!license) return jsonResponse({ error: "An active VCAM PRO license is required to create an activation code." }, 403);

  const code = randomHex(24);
  const codeHash = await sha256Hex(code);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const { error: insertError } = await client.from("vcam_activation_codes").insert({
    code_hash: codeHash,
    user_id: user.id,
    expires_at: expiresAt,
  });
  if (insertError) {
    console.error("Could not create VCAM PRO activation code:", insertError.message);
    return jsonResponse({ error: "Could not create an activation code. Please try again." }, 500);
  }

  return jsonResponse({ activationCode: code, expiresAt });
});
