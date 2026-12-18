import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/useAuth";
import { useSiteSettings } from "@/contexts/useSiteSettings";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { Check, Copy, Download, KeyRound, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import bitcoinLogo from "cryptocurrency-icons/svg/color/btc.svg";
import litecoinLogo from "cryptocurrency-icons/svg/color/ltc.svg";
import ethereumLogo from "cryptocurrency-icons/svg/color/eth.svg";
import tetherLogo from "cryptocurrency-icons/svg/color/usdt.svg";
import usdCoinLogo from "cryptocurrency-icons/svg/color/usdc.svg";

interface VcamPlan {
  id: string;
  name: string;
  duration_months: number;
  price_usd: number;
}

interface VcamPayment {
  id: string;
  plan_id: string;
  amount_usd: number;
  provider_reference: string | null;
  provider_data: Record<string, unknown>;
  status: string;
  created_at: string;
}

interface VcamLicense {
  plan_id: string;
  starts_at: string;
  expires_at: string;
}

const cryptoAssets = [
  { value: "BTC", name: "Bitcoin (BTC)", network: "Bitcoin", setting: "crypto_btc_address", logo: bitcoinLogo },
  { value: "LTC", name: "Litecoin (LTC)", network: "Litecoin", setting: "crypto_ltc_address", logo: litecoinLogo },
  { value: "ETH", name: "Ethereum (ETH)", network: "Ethereum (ERC-20)", setting: "crypto_eth_address", logo: ethereumLogo },
  { value: "USDT_TRC20", name: "Tether (USDT)", network: "Tron (TRC-20)", setting: "crypto_usdt_trc20_address", logo: tetherLogo },
  { value: "USDC_ERC20", name: "USD Coin (USDC)", network: "Ethereum (ERC-20)", setting: "crypto_usdc_erc20_address", logo: usdCoinLogo },
] as const;

const formatCurrency = (amount: number) => new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
}).format(amount);

async function getFunctionError(error: unknown) {
  if (error instanceof FunctionsHttpError) {
    const body: unknown = await error.context.json().catch(() => null);
    if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
      return body.error;
    }
  }
  return error instanceof Error ? error.message : "The request could not be completed.";
}

export function VcamSubscriptionPanel() {
  const { user, signInWithGoogle } = useAuth();
  const { settings, loading: settingsLoading } = useSiteSettings();
  const [plans, setPlans] = useState<VcamPlan[]>([]);
  const [payments, setPayments] = useState<VcamPayment[]>([]);
  const [licenses, setLicenses] = useState<VcamLicense[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [cryptoAsset, setCryptoAsset] = useState<(typeof cryptoAssets)[number]["value"]>("BTC");
  const [transactionHashes, setTransactionHashes] = useState<Record<string, string>>({});
  const [activationCode, setActivationCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const paymentStatuses = useRef(new Map<string, string>());

  const refresh = useCallback(async () => {
    if (!supabase) {
      setLoadingData(false);
      return;
    }

    const { data: planData, error: planError } = await supabase
      .from("vcam_plans")
      .select("id,name,duration_months,price_usd")
      .eq("active", true)
      .order("sort_order");
    if (planError) {
      toast.error(`Could not load VCAM PRO plans: ${planError.message}`);
      setLoadingData(false);
      return;
    }
    const planRows = (planData ?? []) as VcamPlan[];
    setPlans(planRows);
    setSelectedPlanId((current) => current || planRows[0]?.id || "");

    if (!user) {
      setPayments([]);
      setLicenses([]);
      setLoadingData(false);
      return;
    }

    const [paymentResult, licenseResult] = await Promise.all([
      supabase
        .from("vcam_payments")
        .select("id,plan_id,amount_usd,provider_reference,provider_data,status,created_at")
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("vcam_licenses")
        .select("plan_id,starts_at,expires_at")
        .order("expires_at", { ascending: false })
        .limit(20),
    ]);
    const error = paymentResult.error ?? licenseResult.error;
    if (error) {
      toast.error(`Could not load VCAM PRO account details: ${error.message}`);
      setLoadingData(false);
      return;
    }

    const paymentRows = (paymentResult.data ?? []) as VcamPayment[];
    paymentRows.forEach((payment) => {
      if (paymentStatuses.current.get(payment.id) === "pending" && payment.status === "successful") {
        toast.success("Payment approved. Your VCAM PRO access has been extended.");
      }
      paymentStatuses.current.set(payment.id, payment.status);
    });
    setPayments(paymentRows);
    setLicenses((licenseResult.data ?? []) as VcamLicense[]);
    setLoadingData(false);
  }, [user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const hasPendingPayments = payments.some((payment) => payment.status === "pending");
  useEffect(() => {
    if (!user || !hasPendingPayments) return;
    const timer = window.setInterval(() => void refresh(), 8000);
    return () => window.clearInterval(timer);
  }, [user, hasPendingPayments, refresh]);

  const configuredCryptoAssets = useMemo(
    () => cryptoAssets.filter((asset) => settings[asset.setting].trim()),
    [settings],
  );
  const selectedCryptoAsset = configuredCryptoAssets.find((asset) => asset.value === cryptoAsset)
    ?? configuredCryptoAssets[0];
  const activeLicense = licenses
    .filter((license) => new Date(license.expires_at).getTime() > Date.now())
    .sort((left, right) => new Date(right.expires_at).getTime() - new Date(left.expires_at).getTime())[0];

  const startCheckout = async (planId: string) => {
    if (!user) {
      const error = await signInWithGoogle();
      if (error) toast.error(error);
      return;
    }
    if (!supabase || !selectedCryptoAsset) {
      toast.error("Crypto payments are not configured yet. Contact site support.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-vcam-payment", {
        body: { planId, cryptoAsset: selectedCryptoAsset.value },
      });
      if (error) throw new Error(await getFunctionError(error));
      if (data?.error) throw new Error(data.error);
      toast.success(`Payment created for ${formatCurrency(Number(data.amount))}. Follow the payment instructions below.`);
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start the VCAM PRO payment.");
    } finally {
      setSubmitting(false);
    }
  };

  const submitTransactionHash = async (paymentId: string) => {
    if (!supabase) return;
    const transactionHash = transactionHashes[paymentId]?.trim();
    if (!transactionHash) {
      toast.error("Enter the blockchain transaction hash.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("submit-vcam-payment", {
        body: { paymentId, transactionHash },
      });
      if (error) throw new Error(await getFunctionError(error));
      if (data?.error) throw new Error(data.error);
      toast.success("Transaction hash submitted. Access starts after an administrator verifies the payment.");
      setTransactionHashes((current) => ({ ...current, [paymentId]: "" }));
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit the transaction hash.");
    } finally {
      setSubmitting(false);
    }
  };

  const createActivationCode = async () => {
    if (!supabase) return;
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-vcam-activation-code");
      if (error) throw new Error(await getFunctionError(error));
      if (data?.error) throw new Error(data.error);
      if (typeof data?.activationCode !== "string") throw new Error("The activation code could not be loaded.");
      setActivationCode(data.activationCode);
      toast.success("Activation code created. It can be used once and expires in 15 minutes.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create an activation code.");
    } finally {
      setSubmitting(false);
    }
  };

  const downloadLatest = async () => {
    if (!supabase) return;
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("download-vcam-apk");
      if (error) throw new Error(await getFunctionError(error));
      if (data?.error) throw new Error(data.error);
      if (typeof data?.downloadUrl !== "string") throw new Error("The download link could not be loaded.");
      window.location.assign(data.downloadUrl);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create a secure download link.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="surface-panel mb-8 overflow-hidden">
      <div className="border-b border-border/70 bg-gradient-to-br from-blue-50 via-card to-indigo-50 px-5 py-6 sm:px-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">VCAM PRO · Prepaid access</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Purchase app access</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Pay once with crypto. An administrator verifies the payment before access begins. Plans do not auto-renew; if you buy while active, the new term is added after your current expiry.
        </p>
      </div>

      <div className="space-y-6 p-5 sm:p-7">
        {activeLicense && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-green-200 bg-green-50 p-4">
            <div>
              <p className="font-semibold text-green-900">VCAM PRO access is active</p>
              <p className="mt-1 text-sm text-green-800">Expires {new Date(activeLicense.expires_at).toLocaleString()}.</p>
            </div>
            {user && (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={submitting} onClick={createActivationCode}>
                  <KeyRound className="mr-2 h-4 w-4" />
                  Create app activation code
                </Button>
                <Button disabled={submitting} onClick={downloadLatest}>
                  <Download className="mr-2 h-4 w-4" />
                  Download latest APK
                </Button>
              </div>
            )}
          </div>
        )}

        {activationCode && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
            <p className="font-semibold text-blue-900">Enter this one-time code in the Android app</p>
            <code className="mt-3 block break-all rounded-lg bg-white p-3 font-mono text-sm text-slate-900">{activationCode}</code>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(activationCode);
                    toast.success("Activation code copied.");
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Could not copy the activation code.");
                  }
                }}
              >
                <Copy className="mr-2 h-4 w-4" />
                Copy code
              </Button>
              <span className="text-xs text-blue-800">One use only; expires 15 minutes after creation.</span>
            </div>
          </div>
        )}

        {!user ? (
          <div className="rounded-xl border border-border bg-muted/30 p-5 text-center">
            <p className="font-semibold">Sign in to purchase or manage VCAM PRO</p>
            <p className="mt-1 text-sm text-muted-foreground">Use the same Google account that you will use to get the app activation code.</p>
            <Button className="mt-4" onClick={async () => {
              const error = await signInWithGoogle();
              if (error) toast.error(error);
            }}>
              Continue with Google
            </Button>
          </div>
        ) : (
          <>
            <div>
              <h3 className="font-semibold">Choose a prepaid plan</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {plans.map((plan) => (
                  <article key={plan.id} className="flex flex-col rounded-xl border border-border p-4">
                    <p className="font-semibold">{plan.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{formatCurrency(Number(plan.price_usd))}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {plan.duration_months} {plan.duration_months === 1 ? "month" : "months"} of access
                    </p>
                    <Button className="mt-4" disabled={submitting || settingsLoading || !selectedCryptoAsset} onClick={() => void startCheckout(plan.id)}>
                      Choose plan
                    </Button>
                  </article>
                ))}
              </div>
              {loadingData && <p className="mt-3 text-sm text-muted-foreground">Loading plans…</p>}
              {!loadingData && plans.length === 0 && <p className="mt-3 text-sm text-amber-700">VCAM PRO plans are not available yet.</p>}
            </div>

            <div className="rounded-xl border border-border p-4">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="h-4 w-4 text-blue-700" />
                Crypto payment method
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {configuredCryptoAssets.map((asset) => (
                  <button
                    key={asset.value}
                    type="button"
                    aria-pressed={selectedCryptoAsset?.value === asset.value}
                    onClick={() => setCryptoAsset(asset.value)}
                    className={`flex items-center gap-3 rounded-lg border p-3 text-left ${
                      selectedCryptoAsset?.value === asset.value ? "border-blue-600 bg-blue-50" : "border-border"
                    }`}
                  >
                    <img src={asset.logo} alt="" className="h-8 w-8" />
                    <span className="text-sm font-medium">{asset.name}<span className="block text-xs text-muted-foreground">{asset.network}</span></span>
                    {selectedCryptoAsset?.value === asset.value && <Check className="ml-auto h-4 w-4 text-blue-700" />}
                  </button>
                ))}
              </div>
              {!settingsLoading && configuredCryptoAssets.length === 0 && (
                <p className="mt-2 text-sm text-amber-700">Crypto payments are not available until an administrator configures a wallet.</p>
              )}
            </div>

            {payments.length > 0 && (
              <div>
                <h3 className="font-semibold">Your VCAM PRO payments</h3>
                <div className="mt-3 space-y-3">
                  {payments.map((payment) => {
                    const plan = plans.find((item) => item.id === payment.plan_id);
                    const pending = payment.status === "pending";
                    const transactionHashSubmitted = Boolean(payment.provider_reference);
                    return (
                      <article key={payment.id} className="rounded-xl border border-border p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold">{plan?.name ?? "VCAM PRO plan"} · {formatCurrency(Number(payment.amount_usd))}</p>
                            <p className="mt-1 text-xs text-muted-foreground">{new Date(payment.created_at).toLocaleString()}</p>
                            {typeof payment.provider_data.network === "string" && (
                              <p className="mt-1 text-xs text-muted-foreground">
                                {String(payment.provider_data.asset_name ?? payment.provider_data.crypto_asset)} · {payment.provider_data.network}
                              </p>
                            )}
                          </div>
                          <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                            payment.status === "successful" ? "border-green-200 bg-green-50 text-green-800" : "border-amber-200 bg-amber-50 text-amber-800"
                          }`}>{payment.status === "successful" ? "Approved" : payment.status === "pending" ? "Pending verification" : payment.status}</span>
                        </div>

                        {pending && typeof payment.provider_data.wallet_address === "string" && (
                          <div className="mt-4 rounded-lg bg-muted/40 p-3">
                            <p className="text-sm">Send the exact {formatCurrency(Number(payment.amount_usd))} equivalent to this wallet:</p>
                            <code className="mt-2 block break-all rounded bg-white p-2 text-xs">{payment.provider_data.wallet_address}</code>
                            {transactionHashSubmitted ? (
                              <p className="mt-2 text-xs text-muted-foreground">Transaction hash submitted. An administrator will verify the payment.</p>
                            ) : (
                              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                                <Input
                                  value={transactionHashes[payment.id] ?? ""}
                                  onChange={(event) => setTransactionHashes((current) => ({ ...current, [payment.id]: event.target.value }))}
                                  placeholder="Blockchain transaction hash"
                                />
                                <Button disabled={submitting} onClick={() => void submitTransactionHash(payment.id)}>Submit hash</Button>
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
