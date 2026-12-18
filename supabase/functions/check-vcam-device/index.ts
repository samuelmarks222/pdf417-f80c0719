import { jsonResponse, preflight, serviceClient } from "../_shared/http.ts";
import { sha256Hex } from "../_shared/vcam.ts";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (request: Request) => {
  const options = preflight(request);
  if (options) return options;
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const deviceId = request.headers.get("x-device-id")?.trim();
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!deviceId || !uuidPattern.test(deviceId) || !token || !/^[a-f0-9]{64}$/.test(token)) {
    return jsonResponse({ error: "Device authorization is required." }, 401);
  }

  const client = serviceClient();
  const { data, error } = await client.rpc("check_vcam_device", {
    p_device_id: deviceId,
    p_token_hash: await sha256Hex(token),
  });
  if (error) {
    console.error("Could not check VCAM PRO license:", error.message);
    return jsonResponse({ error: "Could not verify the VCAM PRO license." }, 500);
  }

  const result = Array.isArray(data) ? data[0] : data;
  return jsonResponse({ active: Boolean(result?.active), expiresAt: result?.expires_at ?? null });
});
