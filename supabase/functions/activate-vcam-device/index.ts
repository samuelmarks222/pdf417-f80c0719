import { jsonResponse, preflight, serviceClient } from "../_shared/http.ts";
import { randomHex, sha256Hex } from "../_shared/vcam.ts";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (request: Request) => {
  const options = preflight(request);
  if (options) return options;
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  let body: { activationCode?: string; deviceId?: string };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid request body." }, 400);
  }

  const activationCode = body.activationCode?.trim().toLowerCase();
  const deviceId = body.deviceId?.trim();
  if (!activationCode || !/^[a-f0-9]{48}$/.test(activationCode) || !deviceId || !uuidPattern.test(deviceId)) {
    return jsonResponse({ error: "Enter a valid activation code and device identifier." }, 400);
  }

  const token = randomHex(32);
  const client = serviceClient();
  const { data: expiresAt, error } = await client.rpc("activate_vcam_device", {
    p_code_hash: await sha256Hex(activationCode),
    p_device_id: deviceId,
    p_token_hash: await sha256Hex(token),
  });
  if (error) {
    if (error.code === "P0002" || error.code === "42501") {
      return jsonResponse({ error: "Activation code is invalid, expired, used, or has no active license." }, 403);
    }
    console.error("Could not activate VCAM PRO device:", error.message);
    return jsonResponse({ error: "Could not activate this device. Please try again." }, 500);
  }

  return jsonResponse({ deviceToken: token, expiresAt });
});
