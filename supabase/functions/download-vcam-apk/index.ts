import { authenticatedUser, jsonResponse, preflight, serviceClient } from "../_shared/http.ts";

Deno.serve(async (request: Request) => {
  const options = preflight(request);
  if (options) return options;
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const user = await authenticatedUser(request);
  if (!user) return jsonResponse({ error: "Sign in to download VCAM PRO." }, 401);

  const client = serviceClient();
  const { data: license, error: licenseError } = await client
    .from("vcam_licenses")
    .select("id")
    .eq("user_id", user.id)
    .gt("expires_at", new Date().toISOString())
    .limit(1)
    .maybeSingle();
  if (licenseError) return jsonResponse({ error: "Could not verify your VCAM PRO license." }, 500);
  if (!license) return jsonResponse({ error: "An active VCAM PRO license is required to download the app." }, 403);

  const { data: artifact, error: artifactError } = await client
    .from("vcam_release_artifacts")
    .select("version,storage_path,sha256")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (artifactError) return jsonResponse({ error: "Could not load the latest VCAM PRO release." }, 500);
  if (!artifact) return jsonResponse({ error: "No VCAM PRO release has been published yet." }, 404);

  const { data: signedUrl, error: signedUrlError } = await client.storage
    .from("vcam-releases")
    .createSignedUrl(artifact.storage_path, 300, { download: `VCAM-PRO-${artifact.version}.apk` });
  if (signedUrlError || !signedUrl) {
    console.error("Could not create VCAM PRO download link:", signedUrlError?.message);
    return jsonResponse({ error: "Could not create a secure download link." }, 500);
  }

  return jsonResponse({
    version: artifact.version,
    sha256: artifact.sha256,
    downloadUrl: signedUrl.signedUrl,
    expiresInSeconds: 300,
  });
});
