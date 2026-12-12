import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/useAuth";
import { useSiteSettings } from "@/contexts/useSiteSettings";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { ArrowRight, Barcode, Check, Copy, CreditCard, Mail, MessageCircle, ShieldCheck, Smartphone } from "lucide-react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import bitcoinLogo from "cryptocurrency-icons/svg/color/btc.svg";
import litecoinLogo from "cryptocurrency-icons/svg/color/ltc.svg";
import ethereumLogo from "cryptocurrency-icons/svg/color/eth.svg";
import tetherLogo from "cryptocurrency-icons/svg/color/usdt.svg";
import usdCoinLogo from "cryptocurrency-icons/svg/color/usdc.svg";

interface CreditPackage {
  id: string;
  name: string;
  credits: number;
  price_usd: number;
  recommended: boolean;
}

interface PaymentRow {
  id: string;
  package_id: string;
  provider: string;
  amount_usd: number;
  amount_due: number;
  currency: string;
  provider_reference: string | null;
  provider_data: Record<string, unknown>;
  status: string;
  checkout_url: string | null;
  created_at: string;
}

interface CreditRow {
  id: string;
  transaction_type: string;
  delta: number;
  balance_after: number;
  reason: string | null;
  created_at: string;
}

interface BarcodeHistoryRow {
  generation_id: string;
  format: "pdf417" | "code128";
  state_code: string | null;
  revision_id: string | null;
  barcode_data: string | null;
  created_at: string;
}

const BARCODE_HISTORY_PAGE_SIZE = 20;

const currency = (amount: number) => new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
}).format(amount);

const isStalePendingPayment = (payment: PaymentRow) =>
  payment.status === "pending"
  && !(payment.provider === "manual_crypto" && payment.provider_reference)
  && Date.now() - new Date(payment.created_at).getTime() >= 3 * 60 * 60 * 1000;

const isArchivedPayment = (payment: PaymentRow) =>
  payment.status === "expired" || isStalePendingPayment(payment);

const cryptoAssets = [
  { value: "BTC", name: "Bitcoin (BTC)", network: "Bitcoin", setting: "crypto_btc_address", logo: bitcoinLogo },
  { value: "LTC", name: "Litecoin (LTC)", network: "Litecoin", setting: "crypto_ltc_address", logo: litecoinLogo },
  { value: "ETH", name: "Ethereum (ETH)", network: "Ethereum (ERC-20)", setting: "crypto_eth_address", logo: ethereumLogo },
  { value: "USDT_TRC20", name: "Tether (USDT)", network: "Tron (TRC-20)", setting: "crypto_usdt_trc20_address", logo: tetherLogo },
  { value: "USDC_ERC20", name: "USD Coin (USDC)", network: "Ethereum (ERC-20)", setting: "crypto_usdc_erc20_address", logo: usdCoinLogo },
] as const;

const statusClass = (status: string) => {
  if (status === "successful") return "text-green-700 bg-green-50 border-green-200";
  if (status === "pending") return "text-amber-700 bg-amber-50 border-amber-200";
  return "text-destructive bg-destructive/5 border-destructive/20";
};

const Account = () => {
  const { configured, loading, user, profile, signInWithGoogle, refreshProfile } = useAuth();
  const { settings: siteSettings, loading: settingsLoading } = useSiteSettings();
  const [packages, setPackages] = useState<CreditPackage[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [transactions, setTransactions] = useState<CreditRow[]>([]);
  const [selectedPackage, setSelectedPackage] = useState("");
  const [activeCryptoPaymentId, setActiveCryptoPaymentId] = useState<string | null>(null);
  const [provider, setProvider] = useState<"manual_crypto" | "sasapay">("manual_crypto");
  const [mpesaPhoneNumber, setMpesaPhoneNumber] = useState("");
  const [activeSasapayPaymentId, setActiveSasapayPaymentId] = useState<string | null>(null);
  const [sasapayMessage, setSasapayMessage] = useState("");
  const [cryptoAsset, setCryptoAsset] = useState<(typeof cryptoAssets)[number]["value"]>("BTC");
  const [revealedCryptoPaymentIds, setRevealedCryptoPaymentIds] = useState<Set<string>>(() => new Set());
  const [paidCryptoPaymentIds, setPaidCryptoPaymentIds] = useState<Set<string>>(() => new Set());
  const [cryptoTransactionHashes, setCryptoTransactionHashes] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const paymentStatuses = useRef(new Map<string, string>());

  useEffect(() => {
    if (!supabase) return;
    void supabase
      .from("credit_packages")
      .select("id,name,credits,price_usd,recommended")
      .eq("active", true)
      .order("sort_order")
      .then(({ data, error }) => {
        if (error) {
          toast.error(`Could not load packages: ${error.message}`);
          return;
        }
        const packageRows = (data ?? []) as CreditPackage[];
        setPackages(packageRows);
        setSelectedPackage((current) => current || packageRows.find((item) => item.recommended)?.id || packageRows[0]?.id || "");
      });
  }, []);

  const refreshAccount = useCallback(async () => {
    if (!supabase || !user) return;
    const [paymentResult, transactionResult] = await Promise.all([
      supabase.from("credit_payments").select("id,package_id,provider,provider_reference,provider_data,amount_usd,amount_due,currency,status,checkout_url,created_at").order("created_at", { ascending: false }).limit(50),
      supabase.from("credit_transactions").select("id,transaction_type,delta,balance_after,reason,created_at").order("created_at", { ascending: false }).limit(50),
    ]);

    const error = paymentResult.error ?? transactionResult.error;
    if (error) {
      toast.error(`Could not load account data: ${error.message}`);
      return;
    }

    const paymentRows = (paymentResult.data ?? []) as PaymentRow[];
    paymentRows.forEach((payment) => {
      if (paymentStatuses.current.get(payment.id) === "pending" && payment.status === "successful") {
        toast.success("Payment confirmed. Your credits are available.");
      }
      paymentStatuses.current.set(payment.id, payment.status);
    });
    setPayments(paymentRows);
    setTransactions((transactionResult.data ?? []) as CreditRow[]);
    try {
      await refreshProfile();
    } catch (profileError) {
      toast.error(profileError instanceof Error ? profileError.message : "Could not refresh the credit balance.");
    }
  }, [user, refreshProfile]);

  useEffect(() => {
    if (user) void refreshAccount();
  }, [user, refreshAccount]);

  const hasPendingPayments = payments.some((payment) => payment.status === "pending");
  const archivedPayments = payments.filter(isArchivedPayment);
  const visiblePayments = payments.filter((payment) => !isArchivedPayment(payment));
  const singleCreditPrice = Number(packages.find((item) => item.credits === 1)?.price_usd ?? 3);
  const selectedPackageDetails = packages.find((item) => item.id === selectedPackage);
  const configuredCryptoAssets = cryptoAssets.filter((asset) => siteSettings[asset.setting].trim());
  const selectedCryptoAsset = configuredCryptoAssets.find((asset) => asset.value === cryptoAsset)?.value
    ?? configuredCryptoAssets[0]?.value;
  const profileDisplayName = profile?.display_name?.trim() || user?.email?.split("@")[0] || "Account profile";
  const profileInitials = profileDisplayName
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "U";
  const activeCryptoPayment = payments.find((payment) => payment.id === activeCryptoPaymentId && payment.provider === "manual_crypto");
  const activeSasapayPayment = payments.find((payment) => payment.id === activeSasapayPaymentId && payment.provider === "sasapay");
  const checkoutComplete = provider === "sasapay"
    ? activeSasapayPayment?.status === "successful"
    : activeCryptoPayment?.status === "successful";
  const currentCheckoutStep = !selectedPackageDetails ? 1 : checkoutComplete ? 3 : 2;
  const pendingCryptoPayment = payments.find((payment) =>
    payment.provider === "manual_crypto"
      && payment.status === "pending"
      && !isStalePendingPayment(payment)
      && payment.package_id === selectedPackage
      && payment.provider_data.crypto_asset === selectedCryptoAsset
  );
  const pendingSasapayPayment = payments.find((payment) =>
    payment.provider === "sasapay"
      && payment.status === "pending"
      && !isStalePendingPayment(payment)
      && payment.package_id === selectedPackage
  );
  const displayedCryptoPayment = activeCryptoPayment
    ?? (pendingCryptoPayment && revealedCryptoPaymentIds.has(pendingCryptoPayment.id) ? pendingCryptoPayment : null);

  const selectPackage = (packageId: string) => {
    setSelectedPackage(packageId);
    setActiveCryptoPaymentId(null);
    setActiveSasapayPaymentId(null);
  };

  const navigateCheckoutStep = (step: 1 | 2 | 3) => {
    const targetId = step === 1
      ? "credit-package-selection"
      : step === 2
      ? "crypto-checkout"
      : "crypto-payment-complete";
    document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  useEffect(() => {
    if (!user || !hasPendingPayments) return;
    const timer = window.setInterval(() => void refreshAccount(), 5000);
    return () => window.clearInterval(timer);
  }, [user, hasPendingPayments, refreshAccount]);

  const startCheckout = async () => {
    if (!supabase || !selectedPackage) {
      toast.error("Choose an available credit package.");
      return;
    }
    if (provider === "sasapay" && pendingSasapayPayment) {
      setActiveSasapayPaymentId(pendingSasapayPayment.id);
      setSasapayMessage("A payment request is already pending for this package. Check your phone to complete it.");
      return;
    }
    if (provider === "sasapay" && !mpesaPhoneNumber.trim()) {
      toast.error("Enter the M-Pesa phone number for the payment.");
      return;
    }
    if (provider === "manual_crypto" && !selectedCryptoAsset) {
      toast.error("No crypto wallet is configured yet. Contact site support.");
      return;
    }
    if (provider === "manual_crypto" && pendingCryptoPayment && !revealedCryptoPaymentIds.has(pendingCryptoPayment.id)) {
      setActiveCryptoPaymentId(pendingCryptoPayment.id);
      setRevealedCryptoPaymentIds((current) => new Set(current).add(pendingCryptoPayment.id));
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-payment", {
        body: provider === "sasapay"
          ? { packageId: selectedPackage, provider, phoneNumber: mpesaPhoneNumber }
          : { packageId: selectedPackage, provider, cryptoAsset: selectedCryptoAsset },
      });
      if (error instanceof FunctionsHttpError) {
        const responseBody: unknown = await error.context.json().catch(() => null);
        if (
          responseBody !== null
          && typeof responseBody === "object"
          && "error" in responseBody
          && typeof responseBody.error === "string"
        ) {
          throw new Error(responseBody.error);
        }
      }
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (typeof data?.paymentId !== "string") throw new Error("Payment was created, but its details could not be loaded. Check your payment history.");

      if (provider === "sasapay") {
        setActiveSasapayPaymentId(data.paymentId);
        setSasapayMessage(typeof data.message === "string" ? data.message : "Check your phone to complete the M-Pesa payment.");
        toast.success(`${data.message ?? "M-Pesa payment request sent."} Amount: ${data.amount} ${data.currency}.`);
      } else {
        setActiveCryptoPaymentId(data.paymentId);
        setRevealedCryptoPaymentIds((current) => new Set(current).add(data.paymentId));
        toast.success(`Crypto payment created for ${currency(Number(data.amount))}. Send the payment to the address shown below.`);
      }
      await refreshAccount();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start payment.");
    } finally {
      setSubmitting(false);
    }
  };

  const markCryptoPaymentPaid = (paymentId: string) => {
    setActiveCryptoPaymentId(paymentId);
    setPaidCryptoPaymentIds((current) => new Set(current).add(paymentId));
    toast.success("Contact support to confirm your payment. Credits are added after admin verification.");
  };

  const submitCryptoHash = async (paymentId: string) => {
    if (!supabase) return;
    setActiveCryptoPaymentId(paymentId);
    const transactionHash = cryptoTransactionHashes[paymentId]?.trim();
    if (!transactionHash) {
      toast.error("Enter the blockchain transaction hash.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("submit-crypto-payment", {
        body: { paymentId, transactionHash },
      });
      if (error instanceof FunctionsHttpError) {
        const responseBody: unknown = await error.context.json().catch(() => null);
        if (
          responseBody !== null
          && typeof responseBody === "object"
          && "error" in responseBody
          && typeof responseBody.error === "string"
        ) {
          throw new Error(responseBody.error);
        }
      }
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast.success("Transaction hash submitted. Credits will be added after an administrator verifies the payment.");
      setCryptoTransactionHashes((current) => ({ ...current, [paymentId]: "" }));
      await refreshAccount();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit the transaction hash.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <PageShell><div className="container max-w-5xl py-10">Loading account…</div></PageShell>;
  }

  return (
    <PageShell>
      <main className="container max-w-6xl flex-1 py-8 sm:py-12">
        <div className="mb-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Account center</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Your profile</h1>
            <p className="mt-2 text-sm text-muted-foreground">Manage your account, credits, and saved barcode history.</p>
          </div>
        </div>

        {user && (
          <section className="surface-panel relative mb-8 overflow-hidden p-5 sm:p-7">
            <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary/[0.06] blur-3xl" />
            <div className="relative grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(260px,0.65fr)] lg:items-stretch">
              <div className="flex min-w-0 flex-col justify-between gap-6">
                <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                  <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-primary/15 bg-primary text-xl font-bold tracking-wide text-primary-foreground shadow-[0_8px_18px_rgba(18,73,62,0.18)] sm:h-[4.5rem] sm:w-[4.5rem]">
                    {profileInitials}
                  </div>
                  <div className="min-w-0">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Account profile</p>
                      <span className="inline-flex items-center gap-1 rounded-full border border-primary/15 bg-primary/[0.06] px-2 py-0.5 text-[10px] font-semibold text-primary">
                        <Check className="h-3 w-3" />
                        Active
                      </span>
                    </div>
                    <h2 className="truncate text-xl font-bold tracking-tight sm:text-2xl">{profileDisplayName}</h2>
                    <p className="mt-1 flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                      <Mail className="h-4 w-4 shrink-0" />
                      <span className="truncate">{profile?.email || user.email || "Signed-in account"}</span>
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to="/generator"
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-[0_4px_10px_rgba(18,73,62,0.16)] transition hover:-translate-y-0.5 hover:shadow-[0_7px_16px_rgba(18,73,62,0.2)]"
                  >
                    <Barcode className="h-4 w-4" />
                    Open generator
                  </Link>
                  {profile?.is_admin && (
                    <Button asChild size="sm" variant="outline" className="h-10 rounded-xl">
                      <Link to="/admin">
                        <ShieldCheck className="mr-2 h-4 w-4" />
                        Admin dashboard
                      </Link>
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-primary/10 bg-primary/[0.035] p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl border border-primary/10 bg-card text-primary shadow-sm">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Available balance</p>
                    <p className="text-sm font-semibold text-foreground">Credit wallet</p>
                  </div>
                </div>
                <div className="mt-4 flex items-end justify-between gap-3">
                  <p className="text-4xl font-bold tracking-tight text-foreground">{profile?.credit_balance ?? "—"}</p>
                  <span className="pb-1 text-sm font-medium text-muted-foreground">credits</span>
                </div>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  {profile?.is_admin ? "PDF417 generation is free for administrator accounts." : "One credit is used for each PDF417 barcode."}
                </p>
                <a
                  href="#credit-package-selection"
                  className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-primary/15 bg-card px-4 text-sm font-semibold text-primary shadow-sm transition hover:border-primary/30 hover:bg-primary/[0.04]"
                >
                  Browse credit packages
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </div>
          </section>
        )}

        {!isSupabaseConfigured ? (
          <SetupNotice />
        ) : !user ? (
          <>
            <section className="surface-panel relative overflow-hidden p-8 text-center sm:p-12 max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary/20 via-primary to-cyan-400" />
              <h2 className="text-2xl font-bold">Sign in to manage credits</h2>
              <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
                Use your Google account to buy packages, keep a private transaction history, and generate barcodes.
              </p>
              <Button className="mt-5" onClick={async () => {
                const error = await signInWithGoogle();
                if (error) toast.error(error);
              }}>
                Continue with Google
              </Button>
            </section>
            <section className="surface-panel mt-8 p-5 sm:p-6 max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0">
              <div className="mb-5">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Choose a package</p>
                <h2 className="mt-1 text-xl font-bold">Credit packages</h2>
              </div>
              {packages.length === 0 ? <p className="text-sm text-muted-foreground">Package pricing appears here after the Supabase migration is applied.</p> : (
                <div id="credit-package-selection" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {packages.map((item) => <PackageCard key={item.id} item={item} selected={selectedPackage === item.id} referencePrice={singleCreditPrice} onSelect={selectPackage} />)}
                </div>
              )}
            </section>
          </>
        ) : (
          <>
            <BarcodeHistory userId={user.id} />

            <section className="surface-panel mb-8 overflow-hidden max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0">
              <div className="relative overflow-hidden border-b border-border/70 bg-gradient-to-br from-primary/[0.08] via-card to-amber-400/[0.06] px-5 py-6 sm:px-7 sm:py-7">
                <div className="absolute -right-10 -top-20 h-56 w-56 rounded-full bg-primary/[0.07] blur-3xl" />
                <div className="relative flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Credit wallet · Step 1</p>
                    <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Choose your credit package</h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                      Pick the amount that fits your work. Larger packages lower your cost per barcode.
                    </p>
                  </div>
                  <Link to="/generator" className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition hover:border-primary/40 hover:text-primary">
                    Go to generator <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              <div className="p-5 sm:p-7">
                {packages.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No active packages are available right now.</p>
                ) : (
                  <div id="credit-package-selection" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {packages.map((item) => <PackageCard key={item.id} item={item} selected={selectedPackage === item.id} referencePrice={singleCreditPrice} onSelect={selectPackage} />)}
                  </div>
                )}
              </div>

              <div className="-mx-5 border-t border-border/70 bg-slate-50 p-0 sm:mx-0 sm:p-7">
                <div className="mb-5 grid gap-3 sm:grid-cols-2" role="group" aria-label="Payment method">
                  <button
                    type="button"
                    aria-pressed={provider === "manual_crypto"}
                    onClick={() => {
                      setProvider("manual_crypto");
                    }}
                    className={`flex min-h-20 items-center gap-3 rounded-xl border-2 bg-white p-4 text-left transition ${
                      provider === "manual_crypto" ? "border-blue-600 bg-blue-50" : "border-slate-200 hover:border-blue-300"
                    }`}
                  >
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-blue-100 text-lg font-bold text-blue-700">₿</span>
                    <span>
                      <span className="block font-bold text-slate-900">Cryptocurrency</span>
                      <span className="mt-1 block text-xs text-slate-500">Manual wallet payment</span>
                    </span>
                    {provider === "manual_crypto" && <Check className="ml-auto h-4 w-4 text-blue-700" />}
                  </button>
                  <button
                    type="button"
                    aria-pressed={provider === "sasapay"}
                    onClick={() => {
                      setProvider("sasapay");
                      setActiveSasapayPaymentId(pendingSasapayPayment?.id ?? activeSasapayPaymentId);
                      setSasapayMessage(pendingSasapayPayment
                        ? "A payment request is already pending for this package. Check your phone to complete it."
                        : "");
                    }}
                    className={`flex min-h-20 items-center gap-3 rounded-xl border-2 bg-white p-4 text-left transition ${
                      provider === "sasapay" ? "border-emerald-600 bg-emerald-50" : "border-slate-200 hover:border-emerald-300"
                    }`}
                  >
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
                      <Smartphone className="h-5 w-5" />
                    </span>
                    <span>
                      <span className="block font-bold text-slate-900">M-Pesa</span>
                      <span className="mt-1 block text-xs text-slate-500">Mobile money · KES</span>
                    </span>
                    {provider === "sasapay" && <Check className="ml-auto h-4 w-4 text-emerald-700" />}
                  </button>
                </div>
                <div id="crypto-checkout" className="grid min-w-0 grid-cols-1 overflow-hidden border-y border-slate-200 bg-white shadow-xl sm:rounded-3xl sm:border lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
                  <aside className="relative min-w-0 overflow-hidden bg-blue-600 p-6 text-white sm:p-8">
                    <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
                    <div className="absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-blue-400/40 blur-3xl" />
                    <div className="relative flex h-full flex-col">
                      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-[0.16em] text-blue-100">
                        <span>{provider === "sasapay" ? "M-Pesa checkout" : "Crypto checkout"}</span>
                        <span>Step {currentCheckoutStep} of 3</span>
                      </div>
                      <h3 className="mt-8 text-3xl font-bold tracking-tight">
                        {provider === "sasapay" ? "Pay with M-Pesa" : "Pay with crypto"}
                      </h3>
                      <p className="mt-3 max-w-sm text-sm leading-6 text-blue-100">
                        {provider === "sasapay"
                          ? "Enter your Kenyan phone number and approve the secure payment prompt on your phone."
                          : "Choose your coin and network, then send the exact amount to the address provided."}
                      </p>

                      <div className="mt-8 rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-sm">
                        <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-100">Order summary</p>
                        {selectedPackageDetails ? (
                          <>
                            <p className="mt-4 text-xl font-bold">{selectedPackageDetails.name}</p>
                            <p className="mt-1 text-sm text-blue-100">{selectedPackageDetails.credits.toLocaleString()} credits</p>
                          </>
                        ) : (
                          <p className="mt-4 text-sm text-blue-100">Choose a credit package above.</p>
                        )}
                        <div className="mt-5 flex items-end justify-between border-t border-white/20 pt-4">
                          <span className="text-sm text-blue-100">Package price</span>
                          <span className="text-2xl font-bold">{selectedPackageDetails ? currency(Number(selectedPackageDetails.price_usd)) : "—"}</span>
                        </div>
                      </div>

                      <div className="mt-auto flex items-center gap-3 pt-8 text-sm text-blue-50">
                        <ShieldCheck className="h-5 w-5 shrink-0" />
                        <span>Credits are added after your payment is verified.</span>
                      </div>
                    </div>
                  </aside>

                  <div className="min-w-0 p-4 sm:p-8">
                    <div className="mb-8 flex items-center gap-2 sm:gap-4">
                      <button
                        type="button"
                        aria-current={currentCheckoutStep === 1 ? "step" : undefined}
                        onClick={() => navigateCheckoutStep(1)}
                        className={`flex items-center gap-2 text-xs font-semibold sm:text-sm ${selectedPackageDetails ? "text-blue-700" : "text-slate-400"}`}
                      >
                        <span className={`grid h-7 w-7 place-items-center rounded-full ${selectedPackageDetails ? "bg-blue-600 text-white" : "border-2 border-slate-200 bg-white"}`}>
                          {selectedPackageDetails ? <Check className="h-4 w-4" /> : "1"}
                        </span>
                        <span>Package</span>
                      </button>
                      <span className={`h-px flex-1 ${selectedPackageDetails ? "bg-blue-300" : "bg-slate-200"}`} />
                      <button
                        type="button"
                        aria-current={currentCheckoutStep === 2 ? "step" : undefined}
                        onClick={() => navigateCheckoutStep(2)}
                        className={`flex items-center gap-2 text-xs font-semibold sm:text-sm ${currentCheckoutStep >= 2 ? "text-blue-700" : "text-slate-400"}`}
                      >
                        <span className={`grid h-7 w-7 place-items-center rounded-full border-2 ${checkoutComplete ? "border-blue-600 bg-blue-600 text-white" : currentCheckoutStep === 2 ? "border-blue-600 bg-white text-blue-700" : "border-slate-200 bg-white text-slate-400"}`}>
                          {checkoutComplete ? <Check className="h-4 w-4" /> : "2"}
                        </span>
                        <span>{provider === "sasapay" ? "M-Pesa" : "Crypto"}</span>
                      </button>
                      <span className={`h-px flex-1 ${checkoutComplete ? "bg-blue-300" : "bg-slate-200"}`} />
                      <button
                        type="button"
                        aria-current={currentCheckoutStep === 3 ? "step" : undefined}
                        disabled={!checkoutComplete}
                        onClick={() => navigateCheckoutStep(3)}
                        className={`flex items-center gap-2 text-xs font-semibold sm:text-sm ${checkoutComplete ? "text-blue-700" : "cursor-not-allowed text-slate-400"}`}
                      >
                        <span className={`grid h-7 w-7 place-items-center rounded-full border-2 ${checkoutComplete ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white"}`}>
                          {checkoutComplete ? <Check className="h-4 w-4" /> : "3"}
                        </span>
                        <span>Complete</span>
                      </button>
                    </div>

                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Payment</p>
                      <h4 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                        {provider === "sasapay" ? "Pay by M-Pesa" : "Select coin and network"}
                      </h4>
                      <p className="mt-2 text-sm leading-6 text-slate-500">
                        {provider === "sasapay"
                          ? "The amount is converted to KES. A payment prompt will be sent to your phone for approval."
                          : "Make your payment with crypto. Check the network carefully before sending."}
                      </p>
                    </div>

                    {provider === "manual_crypto" ? (
                    <>
                    <p id="crypto-asset-label" className="mb-2 mt-7 block text-sm font-semibold text-slate-700">
                      Crypto and network
                    </p>
                    <div role="group" aria-labelledby="crypto-asset-label" className="grid min-w-0 gap-3 sm:grid-cols-2">
                      {configuredCryptoAssets.map((asset) => (
                        <button
                          key={asset.value}
                          type="button"
                          aria-pressed={selectedCryptoAsset === asset.value}
                          onClick={() => {
                            setCryptoAsset(asset.value);
                            setActiveCryptoPaymentId(null);
                          }}
                          className={`flex min-h-16 w-full min-w-0 items-center gap-3 rounded-xl border-2 px-3 py-3 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${
                            selectedCryptoAsset === asset.value
                              ? "border-blue-600 bg-blue-50 shadow-sm"
                              : "border-slate-200 bg-white hover:border-blue-300"
                          }`}
                        >
                          <img src={asset.logo} alt="" className="h-9 w-9 shrink-0" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-bold text-slate-900">{asset.name}</span>
                            <span className="mt-0.5 block truncate text-xs text-slate-500">{asset.network}</span>
                          </span>
                          {selectedCryptoAsset === asset.value && <Check className="h-4 w-4 shrink-0 text-blue-700" />}
                        </button>
                      ))}
                    </div>
                    {!settingsLoading && configuredCryptoAssets.length === 0 && (
                      <p role="status" className="mt-2 text-sm text-amber-700">Crypto payments are not available until an admin adds a wallet address.</p>
                    )}
                    </>
                    ) : (
                    <>
                    <div className="mt-7">
                      <label htmlFor="mpesa-phone" className="mb-2 block text-sm font-semibold text-slate-700">M-Pesa phone number</label>
                      <Input
                        id="mpesa-phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        value={mpesaPhoneNumber}
                        onChange={(event) => setMpesaPhoneNumber(event.target.value)}
                        placeholder="0712 345 678"
                        className="h-12 rounded-xl"
                      />
                      <p className="mt-2 text-xs text-slate-500">Use a Kenyan Safaricom M-Pesa number. Enter 07…, 01…, or +254… format.</p>
                    </div>
                    {activeSasapayPaymentId && (
                      <div id={checkoutComplete ? "crypto-payment-complete" : "mpesa-payment-status"} className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="font-bold text-slate-900">
                            {checkoutComplete
                              ? "Payment confirmed"
                              : activeSasapayPayment?.status === "pending" || !activeSasapayPayment
                              ? "M-Pesa request sent"
                              : `M-Pesa payment ${activeSasapayPayment.status}`}
                          </p>
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${checkoutComplete ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                            {checkoutComplete ? "Complete" : activeSasapayPayment?.status ?? "Pending"}
                          </span>
                        </div>
                        <p role="status" className="mt-3 text-sm text-slate-700">
                          {checkoutComplete
                            ? "Payment verified. Credits have been added to your balance."
                            : activeSasapayPayment && activeSasapayPayment.status !== "pending"
                            ? `This payment request is ${activeSasapayPayment.status}. You can request a new prompt.`
                            : sasapayMessage || "Check your phone and approve the M-Pesa prompt to complete payment."}
                        </p>
                        {activeSasapayPayment && (
                          <p className="mt-2 text-xs text-slate-500">
                            Amount: {activeSasapayPayment.amount_due.toLocaleString()} {activeSasapayPayment.currency}
                          </p>
                        )}
                      </div>
                    )}
                    </>
                    )}

                    {provider === "manual_crypto" && displayedCryptoPayment && revealedCryptoPaymentIds.has(displayedCryptoPayment.id) && (
                      <div id={checkoutComplete ? "crypto-payment-complete" : "crypto-payment-address"} className="mt-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 sm:p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold text-slate-900">{checkoutComplete ? "Payment confirmed" : "Payment address ready"}</p>
                            <p className="mt-1 text-xs text-slate-600">
                              {String(displayedCryptoPayment.provider_data.asset_name ?? displayedCryptoPayment.provider_data.crypto_asset ?? "Crypto")}
                              {" · "}{String(displayedCryptoPayment.provider_data.network ?? "Network")}
                            </p>
                          </div>
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${checkoutComplete ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                            {checkoutComplete ? "Complete" : "Pending verification"}
                          </span>
                        </div>
                        <p className="mt-4 text-sm font-semibold text-slate-800">
                          {checkoutComplete ? "Verified payment" : "Send"} {currency(Number(displayedCryptoPayment.amount_usd))} equivalent
                        </p>
                        <code className="mt-2 block break-all rounded-xl border border-blue-100 bg-white p-4 text-base font-bold text-slate-900 sm:text-lg">
                          {String(displayedCryptoPayment.provider_data.wallet_address ?? "Wallet address unavailable")}
                        </code>
                        {checkoutComplete ? (
                          <p className="mt-4 text-sm font-semibold text-green-800">Credits have been added to your balance.</p>
                        ) : (
                          <CryptoPaidConfirmation
                            paymentId={displayedCryptoPayment.id}
                            paid={paidCryptoPaymentIds.has(displayedCryptoPayment.id)}
                            onPaid={markCryptoPaymentPaid}
                          />
                        )}
                      </div>
                    )}

                    <Button
                      disabled={!selectedPackage || submitting ||
                        (provider === "manual_crypto" && (settingsLoading || !selectedCryptoAsset)) ||
                        (provider === "sasapay" && !mpesaPhoneNumber.trim() && !pendingSasapayPayment)}
                      onClick={startCheckout}
                      className={`mt-6 h-12 w-full rounded-xl text-base font-bold text-white shadow-lg ${
                        provider === "sasapay"
                          ? "bg-emerald-700 shadow-emerald-700/20 hover:bg-emerald-800"
                          : "bg-blue-600 shadow-blue-600/20 hover:bg-blue-700"
                      }`}
                    >
                      {submitting
                        ? provider === "sasapay" ? "Sending request…" : "Preparing payment…"
                        : provider === "sasapay"
                        ? pendingSasapayPayment ? "View pending M-Pesa request" : "Request M-Pesa payment"
                        : pendingCryptoPayment && revealedCryptoPaymentIds.has(pendingCryptoPayment.id)
                        ? "Create another payment address"
                        : "Show payment address"} <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </section>

            <section className="surface-panel mb-8 p-5 sm:p-6 max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0">
              <div className="mb-5">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Recent activity</p>
                <h2 className="mt-1 text-xl font-bold">Payment history</h2>
              </div>
              {payments.length === 0 ? <p className="text-sm text-muted-foreground">No payments yet.</p> : (
                <>
                {visiblePayments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No recent payment activity.</p>
                ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-xs">
                    <thead className="border-b border-border text-muted-foreground">
                      <tr><th className="pb-2 pr-3">Date</th><th className="pb-2 pr-3">Provider</th><th className="pb-2 pr-3">Amount</th><th className="pb-2 pr-3">Status</th><th className="pb-2">Reference</th></tr>
                    </thead>
                    <tbody>
                      {visiblePayments.map((payment) => (
                        <Fragment key={payment.id}>
                          <tr className="border-b border-border/60">
                            <td className="py-3 pr-3">{new Date(payment.created_at).toLocaleString()}</td>
                            <td className="py-3 pr-3">
                              {payment.provider === "sasapay" ? "SasaPay / M-Pesa"
                                : payment.provider === "manual_crypto" ? `Crypto · ${String(payment.provider_data.asset_name ?? payment.provider_data.crypto_asset ?? "")}`
                                : payment.provider === "legacy" ? "Legacy provider" : "Plisio"}
                            </td>
                            <td className="py-3 pr-3">{payment.currency === "USD" ? currency(Number(payment.amount_usd)) : `${payment.amount_due} ${payment.currency}`}</td>
                            <td className="py-3 pr-3"><span className={`rounded border px-2 py-1 ${statusClass(payment.status)}`}>{payment.status}</span></td>
                            <td className="max-w-40 truncate py-3 font-mono">
                              {payment.provider_reference ?? payment.id}
                              {payment.status === "pending" && payment.checkout_url && (
                                <a href={payment.checkout_url} target="_blank" rel="noreferrer" className="mt-1 block font-sans text-primary hover:underline">
                                  Reopen invoice
                                </a>
                              )}
                            </td>
                          </tr>
                          {payment.provider === "manual_crypto" && payment.status === "pending" && (
                            <tr className="border-b border-border/60 bg-violet-50/40">
                              <td colSpan={5} className="px-3 py-4">
                                <p className="font-semibold">{String(payment.provider_data.asset_name ?? payment.provider_data.crypto_asset ?? "Crypto")} · {String(payment.provider_data.network ?? "Network")} · Pay {currency(Number(payment.amount_usd))} equivalent</p>
                                <p className="mt-1 text-muted-foreground">Reveal the address before sending. Transfers on the wrong network may be permanently lost.</p>
                                {revealedCryptoPaymentIds.has(payment.id) ? (
                                  <>
                                    <code className="mt-3 block break-all rounded-xl border border-blue-100 bg-white p-4 text-base font-bold text-slate-900 sm:text-lg">{String(payment.provider_data.wallet_address ?? "Wallet address unavailable")}</code>
                                    <CryptoPaidConfirmation
                                      paymentId={payment.id}
                                      paid={paidCryptoPaymentIds.has(payment.id)}
                                      onPaid={markCryptoPaymentPaid}
                                    />
                                    {payment.provider_reference ? (
                                      <p className="mt-3 break-all text-muted-foreground">Transaction hash submitted; awaiting admin verification: <span className="font-mono">{payment.provider_reference}</span></p>
                                    ) : (
                                      <div className="mt-3 flex flex-wrap gap-2">
                                        <Input
                                          id={`crypto-hash-${payment.id}`}
                                          value={cryptoTransactionHashes[payment.id] ?? ""}
                                          onChange={(event) => setCryptoTransactionHashes((current) => ({ ...current, [payment.id]: event.target.value }))}
                                          placeholder="Blockchain transaction hash"
                                          autoComplete="off"
                                          className="h-10 min-w-56 flex-1 bg-white"
                                        />
                                        <Button disabled={submitting} onClick={() => submitCryptoHash(payment.id)}>
                                          {submitting ? "Submitting…" : "Submit transaction hash"}
                                        </Button>
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <div className="mt-3">
                                    <Button
                                      variant="outline"
                                      onClick={() => {
                                        setActiveCryptoPaymentId(payment.id);
                                        setRevealedCryptoPaymentIds((current) => new Set(current).add(payment.id));
                                      }}
                                    >
                                      Show payment address
                                    </Button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
                )}
                {archivedPayments.length > 0 && (
                  <details className="mt-4 rounded-lg border border-border/60 px-4 py-3">
                    <summary className="cursor-pointer text-sm font-medium">
                      Older and expired payment requests ({archivedPayments.length})
                    </summary>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full min-w-[560px] text-left text-xs">
                        <thead className="border-b border-border text-muted-foreground">
                          <tr><th className="pb-2 pr-3">Date</th><th className="pb-2 pr-3">Provider</th><th className="pb-2 pr-3">Amount</th><th className="pb-2 pr-3">Status</th><th className="pb-2">Reference</th></tr>
                        </thead>
                        <tbody>
                          {archivedPayments.map((payment) => (
                            <tr key={payment.id} className="border-b border-border/60">
                              <td className="py-2 pr-3">{new Date(payment.created_at).toLocaleString()}</td>
                              <td className="py-2 pr-3">{payment.provider === "manual_crypto" ? `Crypto · ${String(payment.provider_data.asset_name ?? payment.provider_data.crypto_asset ?? "")}` : payment.provider}</td>
                              <td className="py-2 pr-3">{payment.currency === "USD" ? currency(Number(payment.amount_usd)) : `${payment.amount_due} ${payment.currency}`}</td>
                              <td className="py-2 pr-3"><span className={`rounded border px-2 py-1 ${statusClass(payment.status)}`}>{payment.status}</span></td>
                              <td className="max-w-40 truncate py-2 font-mono">{payment.provider_reference ?? payment.id}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                )}
                </>
              )}
            </section>

            <section className="surface-panel p-5 sm:p-6 max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0">
              <div className="mb-5">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Account ledger</p>
                <h2 className="mt-1 text-xl font-bold">Credit history</h2>
              </div>
              {transactions.length === 0 ? <p className="text-sm text-muted-foreground">No credit activity yet.</p> : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-xs">
                    <thead className="border-b border-border text-muted-foreground">
                      <tr><th className="pb-2 pr-3">Date</th><th className="pb-2 pr-3">Activity</th><th className="pb-2 pr-3">Change</th><th className="pb-2 pr-3">Balance</th><th className="pb-2">Reason</th></tr>
                    </thead>
                    <tbody>
                      {transactions.map((entry) => (
                        <tr key={entry.id} className="border-b border-border/60">
                          <td className="py-3 pr-3">{new Date(entry.created_at).toLocaleString()}</td>
                          <td className="py-3 pr-3">{entry.transaction_type.replace("_", " ")}</td>
                          <td className={`py-3 pr-3 font-semibold ${entry.delta > 0 ? "text-green-700" : "text-foreground"}`}>{entry.delta > 0 ? "+" : ""}{entry.delta}</td>
                          <td className="py-3 pr-3">{entry.balance_after}</td>
                          <td className="py-3">{entry.reason ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </PageShell>
  );
};

function BarcodeHistory({ userId }: { userId: string }) {
  const [entries, setEntries] = useState<BarcodeHistoryRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [retryToken, setRetryToken] = useState(0);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadHistory = async () => {
      setLoadingHistory(true);
      setHistoryError(null);
      try {
        if (!supabase) throw new Error("Barcode history is unavailable because Supabase is not configured.");
        const start = page * BARCODE_HISTORY_PAGE_SIZE;
        const { data, count, error } = await supabase
          .from("user_barcode_history")
          .select("generation_id,format,state_code,revision_id,barcode_data,created_at", { count: "exact" })
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .range(start, start + BARCODE_HISTORY_PAGE_SIZE - 1);
        if (error) throw error;
        if (cancelled) return;

        const pageEntries = (data ?? []) as BarcodeHistoryRow[];
        setEntries((current) => page === 0 ? pageEntries : [...current, ...pageEntries]);
        setTotal(count ?? start + pageEntries.length);
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Could not load saved barcodes.";
        setHistoryError(message);
        toast.error(`Could not load saved barcodes: ${message}`);
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    };

    void loadHistory();
    return () => {
      cancelled = true;
    };
  }, [page, retryToken, userId]);

  const copyBarcodeData = async (data: string) => {
    try {
      await navigator.clipboard.writeText(data);
      toast.success("Barcode data copied.");
    } catch (error) {
      console.error("Could not copy saved barcode data:", error);
      toast.error("Could not copy barcode data. Check your browser clipboard permissions.");
    }
  };

  return (
    <section className="surface-panel mb-8 overflow-hidden max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 bg-gradient-to-br from-primary/[0.045] via-card to-card px-5 py-5 sm:px-7">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-primary/10 bg-primary/[0.08] text-primary shadow-sm">
            <Barcode className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">Your library</p>
            <h2 className="mt-0.5 text-lg font-bold tracking-tight sm:text-xl">Generated barcode history</h2>
            <p className="mt-1 text-xs text-muted-foreground">Your saved codes, organized by format and date.</p>
          </div>
        </div>
        <div className="inline-flex shrink-0 items-center gap-2 rounded-full border border-border/80 bg-card px-3.5 py-2 text-sm shadow-sm">
          <span className="font-semibold text-foreground">{total}</span>
          <span className="text-muted-foreground">{total === 1 ? "saved code" : "saved codes"}</span>
        </div>
      </header>

      <div className="space-y-4 p-5 sm:p-7">
        <div className="flex items-start gap-3 rounded-xl border border-primary/10 bg-primary/[0.035] px-4 py-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="text-xs leading-5 text-muted-foreground">
            <span className="font-semibold text-foreground">Private to your account.</span> Only you can access these saved barcode payloads.
          </p>
        </div>

        {historyError && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm">
            <p className="text-destructive">{historyError}</p>
            <Button size="sm" variant="outline" onClick={() => setRetryToken((current) => current + 1)}>Retry</Button>
          </div>
        )}

        {entries.length === 0 && historyError ? null : entries.length === 0 && loadingHistory ? (
          <div className="space-y-3" aria-label="Loading saved barcodes">
            {[0, 1, 2].map((item) => <div key={item} className="h-[4.5rem] animate-pulse rounded-xl border border-border/60 bg-muted/30" />)}
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/[0.16] px-5 py-10 text-center sm:py-12">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-border bg-card text-muted-foreground shadow-sm">
              <Barcode className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-base font-semibold">Your library is ready</h3>
            <p className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-muted-foreground">
              Barcodes you create while signed in will be saved here for quick reference.
            </p>
            <Link
              to="/generator"
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              Create a barcode
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {entries.map((entry) => {
              const barcodeData = entry.barcode_data;
              return (
                <article key={entry.generation_id} className="group rounded-xl border border-border/70 bg-card p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-md sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-primary/10 bg-primary/[0.06] text-primary">
                        <Barcode className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold">{entry.format === "code128" ? "Code 128" : "PDF417"}</h3>
                          {entry.state_code && (
                            <span className="rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                              {entry.state_code}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {entry.revision_id ? `Revision ${entry.revision_id} · ` : ""}
                          <time dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString()}</time>
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-primary/10 bg-primary/[0.045] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-primary">
                      {entry.format}
                    </span>
                  </div>

                  {barcodeData ? (
                    <details className="mt-4 border-t border-border/60 pt-3.5">
                      <summary className="inline-flex cursor-pointer list-none items-center gap-2 text-xs font-semibold text-primary transition hover:text-primary/75">
                        <span className="grid h-6 w-6 place-items-center rounded-lg border border-primary/10 bg-primary/[0.05]">
                          <Barcode className="h-3.5 w-3.5" />
                        </span>
                        View encoded data
                      </summary>
                      <div className="mt-3 space-y-3">
                        <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-border bg-muted/30 p-3.5 text-xs leading-5 text-foreground">{barcodeData}</pre>
                        <Button size="sm" variant="outline" onClick={() => void copyBarcodeData(barcodeData)}>
                          <Copy className="mr-2 h-4 w-4" />
                          Copy data
                        </Button>
                      </div>
                    </details>
                  ) : (
                    <p className="mt-4 flex items-start gap-2 border-t border-border/60 pt-3 text-xs leading-5 text-muted-foreground">
                      <span className="mt-0.5 shrink-0 text-primary"><ShieldCheck className="h-3.5 w-3.5" /></span>
                      Original data wasn’t retained for this older barcode.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {loadingHistory && entries.length > 0 && <p className="text-center text-xs text-muted-foreground">Loading more barcodes…</p>}
        {!loadingHistory && entries.length < total && (
          <div className="pt-1 text-center">
            <Button variant="outline" className="rounded-xl" onClick={() => setPage((current) => current + 1)}>Load more barcodes</Button>
          </div>
        )}
      </div>
    </section>
  );
}

function CryptoPaidConfirmation({
  paymentId,
  paid,
  onPaid,
}: {
  paymentId: string;
  paid: boolean;
  onPaid: (paymentId: string) => void;
}) {
  if (!paid) {
    return (
      <Button
        onClick={() => onPaid(paymentId)}
        className="mt-4 h-12 w-full rounded-xl bg-blue-600 text-base font-bold text-white hover:bg-blue-700"
      >
        <Check className="mr-2 h-5 w-5" />
        PAID
      </Button>
    );
  }

  return (
    <div role="status" className="mt-4 rounded-2xl border-2 border-blue-200 bg-white p-5 text-center shadow-sm">
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-blue-100 text-blue-700">
        <MessageCircle className="h-10 w-10" />
      </div>
      <h4 className="mt-3 text-lg font-bold text-slate-900">Chat with support to confirm</h4>
      <p className="mt-1 text-sm leading-5 text-slate-600">
        Share payment ID <code className="break-all font-semibold text-slate-900">{paymentId}</code>. Credits are added after an admin verifies your payment.
      </p>
      <a
        href="https://t.me/PDF417_PRO"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"
      >
        <MessageCircle className="h-6 w-6" />
        Open support chat
      </a>
    </div>
  );
}

function PackageCard({
  item,
  selected,
  referencePrice,
  onSelect,
}: {
  item: CreditPackage;
  selected: boolean;
  referencePrice: number;
  onSelect: (packageId: string) => void;
}) {
  const price = Number(item.price_usd);
  const credits = Number(item.credits);
  const unitPrice = credits > 0 ? price / credits : price;
  const savings = referencePrice > 0
    ? Math.max(0, Math.round((1 - unitPrice / referencePrice) * 100))
    : 0;

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(item.id)}
      className={`group relative flex min-h-44 flex-col overflow-hidden rounded-2xl border p-3 text-left transition-all hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 sm:min-h-52 sm:p-5 ${
        selected
          ? "border-primary bg-gradient-to-br from-primary/[0.08] via-card to-card ring-2 ring-primary/15 shadow-lg shadow-primary/10"
          : "border-border/80 bg-card hover:border-primary/35 hover:shadow-lg hover:shadow-slate-900/5"
      }`}
    >
      {item.recommended && <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-emerald-500 to-amber-400" />}
      <span className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <span className={`truncate text-xs font-bold uppercase tracking-[0.12em] ${item.recommended ? "text-primary" : "text-muted-foreground"}`}>{item.name}</span>
          {item.recommended && <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[8px] font-bold uppercase tracking-wide text-primary">Top pick</span>}
        </span>
        <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors ${selected ? "border-primary bg-primary text-white" : "border-border bg-white text-transparent group-hover:border-primary/50"}`}>
          <Check className="h-3 w-3" />
        </span>
      </span>

      <span className="mt-3 block text-2xl font-bold leading-none tracking-tight text-foreground sm:mt-5 sm:text-[2rem]">
        {credits.toLocaleString()}
      </span>
      <span className="mt-1 text-xs font-medium text-muted-foreground">barcode credits</span>

      <span className="mt-auto flex flex-wrap items-end justify-between gap-2 border-t border-border/70 pt-3 sm:flex-nowrap sm:pt-4">
        <span>
          <span className="block text-base font-bold tracking-tight sm:text-lg">{currency(price)}</span>
          <span className="mt-0.5 block text-[11px] text-muted-foreground">{currency(unitPrice)} / barcode</span>
        </span>
        {savings > 0 && (
          <span className="mb-0.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-600/10">
            <ArrowRight className="h-3 w-3 -rotate-45" /> Save {savings}%
          </span>
        )}
      </span>

    </button>
  );
}

function PageShell({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen flex flex-col bg-background"><Header />{children}<Footer /></div>;
}

function SetupNotice() {
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
      Supabase is not configured for this deployment. Add <code className="break-all">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="break-all">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> (or the equivalent <code className="break-all">VITE_*</code> variables) to the frontend environment, then deploy the database migration and Edge Functions before enabling credit checkout.
    </div>
  );
}

export default Account;
