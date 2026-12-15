import { useState, useEffect, useCallback, useRef } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { StateForm } from "@/components/StateForm";
import { BarcodePreview } from "@/components/BarcodePreview";
import { AAMVAData, DEFAULT_AAMVA_DATA, generateRandomData } from "@/lib/aamvaData";
import { encodeAAMVA } from "@/lib/aamvaEncoder";
import { getStateConfig, getRevision } from "@/lib/stateConfigs";
import { useSearchParams } from "react-router-dom";
import { loadSavedGeneratorFormData, saveGeneratorFormData } from "@/lib/generatorFormStorage";
import { getMissingBarcodeFields } from "@/lib/generatorValidation";
import { useAuth } from "@/contexts/useAuth";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

function createInitialFormData(stateCode: string, requestedRevision: string | null): AAMVAData {
  const config = getStateConfig(stateCode);
  if (!config) return DEFAULT_AAMVA_DATA;

  const revision = config.revisions.find((item) => item.id === requestedRevision) || config.revisions[0];
  const revisionDate = revision.revisionDate.replace(/\//g, "");
  return {
    ...DEFAULT_AAMVA_DATA,
    ...generateRandomData(stateCode, revision.id),
    stateCode,
    revisionId: revision.id,
    revisionDate: revision.fields.hasRevisionDate && revision.fields.revisionDates ? "" : revisionDate,
  };
}

function initializeFormData(
  requestedState: string | null,
  requestedRevision: string | null,
): { data: AAMVAData; restoreError?: unknown } {
  const initialState = requestedState || "CA";

  try {
    const saved = loadSavedGeneratorFormData();
    if (saved) {
      const savedRevision = getRevision(saved.revisionId);
      if (!savedRevision || savedRevision.state.code !== saved.stateCode) {
        throw new Error("Saved generator form data refers to an unavailable state revision.");
      }

      const matchesRequestedRoute =
        (!requestedState || saved.stateCode === requestedState) &&
        (!requestedRevision || saved.revisionId === requestedRevision);
      if (matchesRequestedRoute) return { data: saved };
    }
  } catch (restoreError) {
    return { data: createInitialFormData(initialState, requestedRevision), restoreError };
  }

  return { data: createInitialFormData(initialState, requestedRevision) };
}

const Index = () => {
  const { user, profile, refreshProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedState = searchParams.get("state");
  const requestedRevision = searchParams.get("revision");
  const [initialFormState] = useState(() => initializeFormData(requestedState, requestedRevision));
  const [formData, setFormData] = useState<AAMVAData>(initialFormState.data);
  const restoreErrorShown = useRef(false);
  const saveErrorShown = useRef(false);
  
  const [encodedData, setEncodedData] = useState<string>("");
  const [code128Text, setCode128Text] = useState<string>("");
  const [showRawData, setShowRawData] = useState(false);
  const [createRequest, setCreateRequest] = useState(0);

  useEffect(() => {
    if (!initialFormState.restoreError || restoreErrorShown.current) return;
    console.error("Could not restore saved generator form data.", initialFormState.restoreError);
    toast.error("Saved details could not be restored. A fresh form has been loaded.");
    restoreErrorShown.current = true;
  }, [initialFormState.restoreError]);

  useEffect(() => {
    document.title = "PDF417 Barcode Generator for USA & Canada | PDF417.LIVE";

    let robotsMeta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!robotsMeta) {
      robotsMeta = document.createElement("meta");
      robotsMeta.name = "robots";
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.content = "index,follow";

    let descriptionMeta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!descriptionMeta) {
      descriptionMeta = document.createElement("meta");
      descriptionMeta.name = "description";
      document.head.appendChild(descriptionMeta);
    }
    descriptionMeta.content = "Use the PDF417.LIVE barcode generator for USA and Canada formats. Select a state or province, enter test data, preview the barcode, and download a PNG.";

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = "https://pdf417.live/generator";
  }, []);

  useEffect(() => {
    try {
      saveGeneratorFormData(formData);
      saveErrorShown.current = false;
    } catch (error) {
      console.error("Could not save generator form data in this browser.", error);
      if (!saveErrorShown.current) {
        toast.error("Your details could not be saved in this browser.");
        saveErrorShown.current = true;
      }
    }
  }, [formData]);

  useEffect(() => {
    const revisionData = getRevision(formData.revisionId);
    if (revisionData) {
      const { state, revision } = revisionData;
      const encoded = encodeAAMVA(formData, state.iin, revision.aamvaVersion, revision.jurisdictionVersion);
      setEncodedData(encoded);
    }
  }, [formData]);

  const handleFormChange = (data: AAMVAData) => {
    if (data.stateCode !== formData.stateCode || data.revisionId !== formData.revisionId) {
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        next.set("state", data.stateCode);
        next.set("revision", data.revisionId);
        return next;
      }, { replace: true });
    }
    setFormData(data);
  };

  const handleCreate = () => {
    const revision = getRevision(formData.revisionId)?.revision;
    const missingFields = getMissingBarcodeFields(formData, revision?.fields.dateFormat);
    if (missingFields.length > 0) {
      toast.error(`Complete these required fields before creating: ${missingFields.join(", ")}.`);
      return;
    }
    setCreateRequest((request) => request + 1);
  };

  const handleGenerate = useCallback(async (
    generationId: string,
    dataDigest: string,
    barcodeData: string,
    format: "pdf417" | "code128",
  ) => {
    if (!isSupabaseConfigured || !supabase) {
      toast.error("Credits are not configured. Sign-in and credit services are unavailable.");
      return false;
    }
    if (!user) {
      toast.error("Sign in with Google before generating a barcode.");
      return false;
    }

    const { error } = await supabase.rpc("record_barcode_generation", {
      p_generation_id: generationId,
      p_data_digest: dataDigest,
      p_barcode_data: barcodeData,
      p_format: format,
      p_state_code: format === "pdf417" ? formData.stateCode : null,
      p_revision_id: format === "pdf417" ? formData.revisionId : null,
    });
    if (error) {
      if (format === "pdf417" && error.message.toLowerCase().includes("insufficient credits")) {
        toast.error("You need more credits to generate a barcode.");
      } else {
        toast.error(`Barcode could not be saved to your profile: ${error.message}`);
      }
      return false;
    }

    void refreshProfile().catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Could not refresh the credit balance.");
    });
    return true;
  }, [user, refreshProfile, formData.stateCode, formData.revisionId]);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      
      <main className="flex-1 bg-white py-3 sm:py-4">
        <div className="container max-w-screen-2xl max-sm:!px-0">
          <div className="hidden">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Barcode workspace</p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Create a barcode</h1>
              <p className="mt-2 text-sm text-muted-foreground">Select a format, enter your test data, and preview before downloading.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link to="/account" className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold shadow-sm transition hover:border-primary/40 hover:text-primary">
                {profile?.credit_balance ?? "—"} credits <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
          <div className="hidden">
            <div className="text-sm">
              <span className="font-medium text-muted-foreground">Signed in as </span>
              <strong className="font-semibold">{user?.email ?? "Guest"}</strong>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="text-muted-foreground">
                Code 128 is always free. {profile?.is_admin ? "Admin PDF417 generation is free." : user ? "PDF417 generation uses one credit." : "Sign in to generate a credit-based PDF417 barcode."}
              </span>
              <Button asChild size="sm" variant="outline" className="rounded-full"><Link to="/account">Manage credits</Link></Button>
            </div>
          </div>
          {!isSupabaseConfigured && (
            <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              Credit-backed generation is unavailable until Supabase is configured for this deployment.
            </div>
          )}
          {/* Form */}
          <div className="mx-auto w-full max-w-6xl">
            <p className="mb-1 text-center text-xs text-muted-foreground sm:text-right">
              Form details are saved and restored in this browser. Signed-in barcode data is also saved to your private Profile history.
            </p>
            <StateForm data={formData} onChange={handleFormChange} onCreate={handleCreate} />
          </div>

          <div className="mx-auto mt-6 w-full max-w-6xl overflow-hidden">
            {/* Barcode Preview - below form like pdf417.pro */}
            <BarcodePreview
              data={encodedData}
              code128Text={code128Text}
              onCode128TextChange={setCode128Text}
              onGenerate={handleGenerate}
              onSaveCode128={user ? handleGenerate : undefined}
              isAdmin={Boolean(profile?.is_admin)}
              createRequest={createRequest}
            />
            {/* Raw Data Toggle */}
            <div className="border-t border-border/70 p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">Raw barcode data</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Inspect the encoded payload if needed.</p>
                </div>
                <button
                  onClick={() => setShowRawData(!showRawData)}
                  className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-primary hover:border-primary/40 hover:bg-primary/5"
                >
                  {showRawData ? "Hide" : "Show"}
                </button>
              </div>

              {showRawData && (
                <pre className="mt-4 max-h-48 overflow-x-auto overflow-y-auto rounded-xl border border-border bg-muted/60 p-4 text-[11px] leading-5 text-muted-foreground">
                  {encodedData.split("\n").map((line, i) => (
                    <div key={i}>{line || " "}</div>
                  ))}
                </pre>
              )}
            </div>

            {/* Need help section - matches pdf417.pro */}
            <div className="border-t border-border/70 px-5 py-6 text-center sm:px-8">
              <h3 className="text-lg font-bold">Need a hand?</h3>
              <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                Fill in the fields and click the "Create" button and your barcode will appear.
                All barcodes are generated in accordance with official AAMVA documentation.
              </p>
            </div>

            {/* Legal Disclaimer */}
            <div className="border-t border-border/70 p-4 text-center">
              <p className="text-xs leading-5 text-amber-900">
                <strong>⚠️ Disclaimer:</strong> This tool is for <strong>educational and testing purposes only</strong>.
                Do not use generated barcodes for fraudulent identification or any illegal activity.
              </p>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Index;
