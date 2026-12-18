import { authenticatedUser, jsonResponse, preflight, serviceClient } from "../_shared/http.ts";
import { vcamCryptoAssets } from "../_shared/vcam.ts";

Deno.serve(async (request: Request) => {
  const options = preflight(request);
  if (options) return options;
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const user = await authenticatedUser(request);
  if (!user) return jsonResponse({ error: "Sign in to purchase a VCAM PRO plan." }, 401);

  let body: { planId?: string; cryptoAsset?: string };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid request body." }, 400);
  }

  const asset = body.cryptoAsset && Object.prototype.hasOwnProperty.call(vcamCryptoAssets, body.cryptoAsset)
    ? vcamCryptoAssets[body.cryptoAsset as keyof typeof vcamCryptoAssets]
    : null;
  if (!body.planId || !asset) {
    return jsonResponse({ error: "Choose an available plan and supported crypto network." }, 400);
  }

  const client = serviceClient();
  const { data: plan, error: planError } = await client
    .from("vcam_plans")
    .select("id,name,duration_months,price_usd")
    .eq("id", body.planId)
    .eq("active", true)
    .maybeSingle();
  if (planError) return jsonResponse({ error: "Could not load the selected VCAM PRO plan." }, 500);
  if (!plan) return jsonResponse({ error: "That VCAM PRO plan is not available." }, 404);

  const { data: settings, error: settingsError } = await client
    .from("site_settings")
    .select(asset.setting)
    .eq("id", 1)
    .maybeSingle();
  if (settingsError) return jsonResponse({ error: "Could not load the configured crypto wallet." }, 500);
  const walletAddress = settings?.[asset.setting];
  if (typeof walletAddress !== "string" || !walletAddress.trim()) {
    return jsonResponse({ error: `Manual ${asset.name} payments are not configured yet. Contact an administrator.` }, 503);
  }

  const { data: payment, error: insertError } = await client
    .from("vcam_payments")
    .insert({
      user_id: user.id,
      plan_id: plan.id,
      duration_months: plan.duration_months,
      amount_usd: plan.price_usd,
      provider_data: {
        crypto_asset: body.cryptoAsset,
        asset_name: asset.name,
        network: asset.network,
        wallet_address: walletAddress.trim(),
      },
    })
    .select("id")
    .single();
  if (insertError || !payment) {
    console.error("Could not create VCAM PRO payment:", insertError?.message);
    return jsonResponse({ error: "Could not start the VCAM PRO payment." }, 500);
  }

  return jsonResponse({
    paymentId: payment.id,
    plan: plan.name,
    durationMonths: plan.duration_months,
    amount: Number(plan.price_usd).toFixed(2),
    currency: "USD",
    asset: body.cryptoAsset,
    assetName: asset.name,
    network: asset.network,
    walletAddress: walletAddress.trim(),
    status: "pending",
  });
});
