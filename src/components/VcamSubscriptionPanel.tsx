import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/useAuth";
import { useSiteSettings } from "@/contexts/useSiteSettings";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { Check, Copy, Download, KeyRound, MessageCircle, ShieldCheck } from "lucide-react";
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
  { value: "BTC", name: "Bitcoin (BTC)", network: "Bitcoin", setting: "vcam_crypto_btc_address", logo: bitcoinLogo },
  { value: "LTC", name: "Litecoin (LTC)", network: "Litecoin", setting: "vcam_crypto_ltc_address", logo: litecoinLogo },
  { value: "ETH", name: "Ethereum (ETH)", network: "Ethereum (ERC-20)", setting: "vcam_crypto_eth_address", logo: ethereumLogo },
  { value: "USDT_TRC20", name: "Tether (USDT)", network: "Tron (TRC-20)", setting: "vcam_crypto_usdt_trc20_address", logo: tetherLogo },
  { value: "USDC_ERC20", name: "USD Coin (USDC)", network: "Ethereum (ERC-20)", setting: "vcam_crypto_usdc_erc20_address", logo: usdCoinLogo },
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
  const [activePaymentId, setActivePaymentId] = useState<string | null>(null);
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
    setSelectedPlanId((current) => planRows.some((plan) => plan.id === current) ? current : planRows[0]?.id ?? "");

    if (!user) {
      setPayments([]);
      setLicenses([]);
      setActivePaymentId(null);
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
    setActivePaymentId((current) => current && paymentRows.some((payment) => payment.id === current)
      ? current
      : paymentRows[0]?.id ?? null);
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
  const selectedPlan = plans.find((plan) => plan.id === selectedPlanId);
  const activePayment = payments.find((payment) => payment.id === activePaymentId);
  const checkoutComplete = activePayment?.status === "successful";
  const checkoutStep = !selectedPlan ? 1 : checkoutComplete ? 3 : 2;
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
    const pendingPayment = payments.find((payment) =>
      payment.plan_id === planId
      && payment.status === "pending"
      && payment.provider_data.crypto_asset === selectedCryptoAsset.value,
    );
    if (pendingPayment) {
      setActivePaymentId(pendingPayment.id);
      toast.info("Your pending payment address is shown below.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-vcam-payment", {
        body: { planId, cryptoAsset: selectedCryptoAsset.value },
      });
      if (error) throw new Error(await getFunctionError(error));
      if (data?.error) throw new Error(data.error);
      if (typeof data?.paymentId !== "string") throw new Error("Payment was created, but its details could not be loaded. Please refresh and check your payment history.");
      setActivePaymentId(data.paymentId);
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
    <section className="surface-panel overflow-hidden">
      <div className="border-b border-border/70 bg-gradient-to-br from-blue-50 via-card to-indigo-50 px-5 py-6 sm:px-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">VCAM PRO plans</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Choose your access term</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Plans include Android camera publishing, incoming stream playback, and access to the app's activation and download tools.
          Approved renewals extend any access period that is still active.
        </p>
      </div>

      <div className="space-y-6 p-4 sm:p-7">
        {activeLicense && user && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-green-200 bg-green-50 p-4">
            <div>
              <p className="font-semibold text-green-900">VCAM PRO access is active</p>
              <p className="mt-1 text-sm text-green-800">Expires {new Date(activeLicense.expires_at).toLocaleString()}.</p>
            </div>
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

        <div id="vcam-plan-selection">
          <div className="mb-4">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Choose an access term · Step 1</p>
            <h3 className="mt-1 text-xl font-bold text-slate-950">Select your plan</h3>
            <p className="mt-1 text-sm text-slate-600">Compare the available terms, then select one to continue.</p>
          </div>
          <div role="group" aria-label="VCAM PRO prepaid plans" className="grid gap-3 sm:grid-cols-3">
            {plans.map((plan) => (
              <button
                key={plan.id}
                type="button"
                aria-pressed={selectedPlanId === plan.id}
                onClick={() => {
                  setSelectedPlanId(plan.id);
                  setActivePaymentId(null);
                }}
                className={`flex min-h-36 flex-col rounded-2xl border-2 p-4 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${
                  selectedPlanId === plan.id
                    ? "border-blue-600 bg-blue-50 shadow-sm"
                    : "border-slate-200 bg-white hover:border-blue-300"
                }`}
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{plan.name}</span>
                  {selectedPlanId === plan.id && <Check className="h-4 w-4 text-blue-700" aria-hidden="true" />}
                </span>
                <span className="mt-3 text-2xl font-extrabold tracking-tight text-slate-950">{formatCurrency(Number(plan.price_usd))}</span>
                <span className="mt-1 text-sm text-slate-600">
                  {plan.duration_months} {plan.duration_months === 1 ? "month" : "months"} of access
                </span>
              </button>
            ))}
          </div>
          {loadingData && <p role="status" className="mt-3 text-sm text-muted-foreground">Loading plans…</p>}
          {!loadingData && plans.length === 0 && <p role="status" className="mt-3 text-sm text-amber-700">VCAM PRO plans are not available yet.</p>}
        </div>

        <div id="vcam-crypto-checkout" className="grid min-w-0 overflow-hidden border-y border-slate-200 bg-white shadow-xl sm:rounded-3xl sm:border lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr]">
          <aside className="relative min-w-0 overflow-hidden bg-blue-600 p-6 text-white sm:p-8">
            <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-blue-400/40 blur-3xl" />
            <div className="relative flex h-full flex-col">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-[0.16em] text-blue-100">
                <span>Plan summary</span>
                <span>Step {checkoutStep} of 3</span>
              </div>
              <h3 className="mt-8 text-3xl font-bold tracking-tight">Pay with crypto</h3>
              <p className="mt-3 max-w-sm text-sm leading-6 text-blue-100">
                Select your coin and network, send the exact amount, then submit the transaction hash for manual review.
              </p>

              <div className="mt-8 rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-sm">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-100">Order summary</p>
                {selectedPlan ? (
                  <>
                    <p className="mt-4 text-xl font-bold">{selectedPlan.name}</p>
                    <p className="mt-1 text-sm text-blue-100">
                      {selectedPlan.duration_months} {selectedPlan.duration_months === 1 ? "month" : "months"} of access
                    </p>
                  </>
                ) : (
                  <p className="mt-4 text-sm text-blue-100">Choose a prepaid plan above.</p>
                )}
                <div className="mt-5 flex items-end justify-between gap-3 border-t border-white/20 pt-4">
                  <span className="text-sm text-blue-100">Plan price</span>
                  <span className="text-2xl font-bold">{selectedPlan ? formatCurrency(Number(selectedPlan.price_usd)) : "—"}</span>
                </div>
              </div>

              <div className="mt-auto flex items-center gap-3 pt-8 text-sm text-blue-50">
                <ShieldCheck className="h-5 w-5 shrink-0" />
                <span>Access begins only after an administrator verifies the payment.</span>
              </div>
            </div>
          </aside>

          <div className="min-w-0 p-4 sm:p-8">
            <div className="mb-8 flex items-center gap-2 sm:gap-4">
              <span className={`flex items-center gap-2 text-xs font-semibold sm:text-sm ${selectedPlan ? "text-blue-700" : "text-slate-400"}`}>
                <span className={`grid h-7 w-7 place-items-center rounded-full ${selectedPlan ? "bg-blue-600 text-white" : "border-2 border-slate-200 bg-white"}`}>
                  {selectedPlan ? <Check className="h-4 w-4" /> : "1"}
                </span>
                <span>Plan</span>
              </span>
              <span className={`h-px flex-1 ${selectedPlan ? "bg-blue-300" : "bg-slate-200"}`} />
              <span className={`flex items-center gap-2 text-xs font-semibold sm:text-sm ${checkoutStep >= 2 ? "text-blue-700" : "text-slate-400"}`}>
                <span className={`grid h-7 w-7 place-items-center rounded-full border-2 ${checkoutComplete ? "border-blue-600 bg-blue-600 text-white" : checkoutStep === 2 ? "border-blue-600 bg-white text-blue-700" : "border-slate-200 bg-white text-slate-400"}`}>
                  {checkoutComplete ? <Check className="h-4 w-4" /> : "2"}
                </span>
                <span>Crypto</span>
              </span>
              <span className={`h-px flex-1 ${checkoutComplete ? "bg-blue-300" : "bg-slate-200"}`} />
              <span className={`flex items-center gap-2 text-xs font-semibold sm:text-sm ${checkoutComplete ? "text-blue-700" : "text-slate-400"}`}>
                <span className={`grid h-7 w-7 place-items-center rounded-full border-2 ${checkoutComplete ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white text-slate-400"}`}>
                  {checkoutComplete ? <Check className="h-4 w-4" /> : "3"}
                </span>
                <span>Complete</span>
              </span>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Payment</p>
              <h4 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Select coin and network</h4>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Choose an available asset and network for this plan. Make sure the network matches the selected coin.
              </p>
            </div>

            <p id="vcam-crypto-asset-label" className="mb-2 mt-7 block text-sm font-semibold text-slate-700">Crypto and network</p>
            <div role="group" aria-labelledby="vcam-crypto-asset-label" className="grid min-w-0 gap-3 sm:grid-cols-2">
              {configuredCryptoAssets.map((asset) => (
                <button
                  key={asset.value}
                  type="button"
                  aria-pressed={selectedCryptoAsset?.value === asset.value}
                  onClick={() => {
                    setCryptoAsset(asset.value);
                    setActivePaymentId(null);
                  }}
                  className={`flex min-h-16 w-full min-w-0 items-center gap-3 rounded-xl border-2 px-3 py-3 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${
                    selectedCryptoAsset?.value === asset.value
                      ? "border-blue-600 bg-blue-50 shadow-sm"
                      : "border-slate-200 bg-white hover:border-blue-300"
                  }`}
                >
                  <img src={asset.logo} alt="" className="h-9 w-9 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-slate-900">{asset.name}</span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500">{asset.network}</span>
                  </span>
                  {selectedCryptoAsset?.value === asset.value && <Check className="h-4 w-4 shrink-0 text-blue-700" />}
                </button>
              ))}
            </div>
            {!settingsLoading && configuredCryptoAssets.length === 0 && (
              <p role="status" className="mt-2 text-sm text-amber-700">Crypto payments are not available until an administrator configures a wallet.</p>
            )}

            {activePayment && activePayment.status === "pending" && typeof activePayment.provider_data.wallet_address === "string" && (
              <div className="mt-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">Payment address ready</p>
                    <p className="mt-1 text-xs text-slate-600">
                      {String(activePayment.provider_data.asset_name ?? activePayment.provider_data.crypto_asset ?? "Crypto")}
                      {" · "}{String(activePayment.provider_data.network ?? "Network")}
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Pending verification</span>
                </div>
                <p className="mt-4 text-sm font-semibold text-slate-800">
                  Send {formatCurrency(Number(activePayment.amount_usd))} equivalent
                </p>
                <code className="mt-2 block break-all rounded-xl border border-blue-100 bg-white p-4 text-sm font-bold text-slate-900 sm:text-base">
                  {activePayment.provider_data.wallet_address}
                </code>
                {activePayment.provider_reference ? (
                  <p className="mt-3 break-all text-sm text-slate-600">
                    Transaction hash submitted; awaiting administrator verification: <span className="font-mono">{activePayment.provider_reference}</span>
                  </p>
                ) : (
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <Input
                      value={transactionHashes[activePayment.id] ?? ""}
                      onChange={(event) => setTransactionHashes((current) => ({ ...current, [activePayment.id]: event.target.value }))}
                      placeholder="Blockchain transaction hash"
                      autoComplete="off"
                      className="h-11 min-w-0 flex-1 bg-white"
                    />
                    <Button disabled={submitting} onClick={() => void submitTransactionHash(activePayment.id)}>
                      {submitting ? "Submitting…" : "Submit transaction hash"}
                    </Button>
                  </div>
                )}
                <p className="mt-3 text-xs leading-5 text-slate-600">
                  Check the network carefully before sending. Access is enabled only after an administrator verifies receipt.
                </p>
                <div className="mt-4 rounded-xl border border-blue-200 bg-white p-4">
                  <p className="text-sm font-semibold text-slate-900">Paid for VCAM PRO?</p>
                  <p className="mt-1 text-sm leading-5 text-slate-600">
                    After sending payment, submit the transaction hash above, then chat with the admin to request payment verification and software access.
                  </p>
                  <a
                    href={`https://t.me/PDF417_PRO?text=${encodeURIComponent(`Hi, I have paid for VCAM PRO plan ${plans.find((plan) => plan.id === activePayment.plan_id)?.name ?? activePayment.plan_id}. Payment ID: ${activePayment.id}. Please verify my payment and release my software access.`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700 sm:w-auto"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Chat with admin for software access
                  </a>
                </div>
              </div>
            )}
            {activePayment?.status === "successful" && (
              <div role="status" className="mt-6 rounded-2xl border border-green-200 bg-green-50 p-4">
                <p className="font-semibold text-green-900">Payment approved</p>
                <p className="mt-1 text-sm text-green-800">Your VCAM PRO access is active. You can create an activation code above.</p>
              </div>
            )}

            <Button
              disabled={!selectedPlanId || submitting || settingsLoading || !selectedCryptoAsset}
              onClick={() => void startCheckout(selectedPlanId)}
              className="mt-6 h-12 w-full rounded-xl bg-blue-600 text-base font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700"
            >
              {submitting ? "Preparing payment…" : user ? "Show payment address" : "Sign in to purchase"}
            </Button>
          </div>
        </div>

        {!user && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
            <p className="text-sm font-semibold text-slate-900">Sign in to pay or manage app access</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">Use the Google account where you want the VCAM PRO license and activation code.</p>
            <Button className="mt-3 bg-blue-600 text-white hover:bg-blue-700" onClick={async () => {
              const error = await signInWithGoogle();
              if (error) toast.error(error);
            }}>
              Continue with Google
            </Button>
          </div>
        )}

        {user && payments.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="mb-4">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Recent activity</p>
              <h3 className="mt-1 text-xl font-bold text-slate-950">VCAM PRO payment history</h3>
            </div>
            <div className="space-y-3">
              {payments.map((payment) => {
                const plan = plans.find((item) => item.id === payment.plan_id);
                const selected = payment.id === activePayment?.id;
                return (
                  <article key={payment.id} className={`rounded-xl border p-4 ${selected ? "border-blue-200 bg-blue-50/60" : "border-slate-200"}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-slate-900">{plan?.name ?? "VCAM PRO plan"} · {formatCurrency(Number(payment.amount_usd))}</p>
                        <p className="mt-1 text-xs text-slate-600">{new Date(payment.created_at).toLocaleString()}</p>
                        {typeof payment.provider_data.network === "string" && (
                          <p className="mt-1 text-xs text-slate-600">
                            {String(payment.provider_data.asset_name ?? payment.provider_data.crypto_asset)} · {payment.provider_data.network}
                          </p>
                        )}
                      </div>
                      <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                        payment.status === "successful" ? "border-green-200 bg-green-50 text-green-800" : payment.status === "pending" ? "border-amber-200 bg-amber-50 text-amber-800" : "border-slate-200 bg-slate-50 text-slate-700"
                      }`}>{payment.status === "successful" ? "Approved" : payment.status === "pending" ? "Pending verification" : payment.status}</span>
                    </div>
                    {!selected && payment.status === "pending" && (
                      <Button variant="outline" size="sm" className="mt-3" onClick={() => setActivePaymentId(payment.id)}>
                        Show payment details
                      </Button>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
