import { useEffect, useRef, useState } from "react";
import * as bwipjs from "bwip-js";
import { Button } from "@/components/ui/button";
import { Barcode, ChevronDown, Download, Sparkles } from "lucide-react";
import { renderPdf417 } from "@/lib/pdf417Renderer";

interface BarcodePreviewProps {
  data: string;
  code128Text?: string;
  onCode128TextChange?: (value: string) => void;
  onGenerate?: GenerationRecorder;
  onSaveCode128?: GenerationRecorder;
  isAdmin?: boolean;
  createRequest?: number;
}

type GenerationRecorder = (
  generationId: string,
  dataDigest: string,
  barcodeData: string,
  format: "pdf417" | "code128",
) => Promise<boolean>;

export function BarcodePreview({ data, code128Text = "", onCode128TextChange, onGenerate, onSaveCode128, isAdmin = false, createRequest = 0 }: BarcodePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasRef2 = useRef<HTMLCanvasElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState(false);
  const [generated2, setGenerated2] = useState(false);

  const recordGeneration = async (format: "pdf417" | "code128", text: string, handler?: GenerationRecorder) => {
    if (!handler) {
      return false;
    }

    const digestInput = new TextEncoder().encode(`${format}\0${text}`);
    const digestBuffer = await crypto.subtle.digest("SHA-256", digestInput);
    const dataDigest = [...new Uint8Array(digestBuffer)]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
    return handler(crypto.randomUUID(), dataDigest, text, format);
  };

  const generateBarcode = async () => {
    if (!data || !canvasRef.current) {
      setGenerated(false);
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      const output = document.createElement("canvas");
      renderPdf417(output, data);

      if (!canvasRef.current.getContext("2d")) throw new Error("Could not display generated barcode.");
      const canPublish = await recordGeneration("pdf417", data, onGenerate);
      if (!canPublish) return;

      canvasRef.current.width = output.width;
      canvasRef.current.height = output.height;
      const context = canvasRef.current.getContext("2d");
      if (!context) throw new Error("Could not display generated barcode.");
      context.drawImage(output, 0, 0);
      setGenerated(true);
    } catch (err) {
      console.error("Barcode generation error:", err);
      setError(err instanceof Error ? err.message : "Failed to generate barcode. Please check your data.");
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadCanvas = (canvas: HTMLCanvasElement, name: string, type: "png" | "jpeg") => {
    const output = document.createElement("canvas");
    output.width = canvas.width;
    output.height = canvas.height;
    const context = output.getContext("2d");
    if (!context) return;
    if (type === "jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, output.width, output.height);
    }
    context.drawImage(canvas, 0, 0);
    const link = document.createElement("a");
    link.download = `${name}-${Date.now()}.${type}`;
    link.href = output.toDataURL(type === "png" ? "image/png" : "image/jpeg", 0.92);
    link.click();
  };

  const downloadBarcode = (type: "png" | "jpeg") => {
    if (!canvasRef.current || !generated) return;
    downloadCanvas(canvasRef.current, "pdf417-barcode", type);
  };

  const generateCode128 = async () => {
    if (!code128Text || !canvasRef2.current) {
      setGenerated2(false);
      return;
    }

    setIsGenerating(true);
    setError(null);
    try {
      const output = document.createElement("canvas");
      await bwipjs.toCanvas(output, {
        bcid: "code128",
        text: code128Text,
      });

      if (onSaveCode128) {
        try {
          await recordGeneration("code128", code128Text, onSaveCode128);
        } catch (historyError) {
          console.error("Could not save Code 128 history:", historyError);
          setError("Code 128 was created, but its history could not be saved to your profile.");
        }
      }

      if (!canvasRef2.current.getContext("2d")) throw new Error("Could not display generated barcode.");
      canvasRef2.current.width = output.width;
      canvasRef2.current.height = output.height;
      const context = canvasRef2.current.getContext("2d");
      if (!context) throw new Error("Could not display generated barcode.");
      context.drawImage(output, 0, 0);
      setGenerated2(true);
    } catch (err) {
      console.error("Code 128 generation error:", err);
      setError("Failed to generate the Code 128 barcode.");
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadCode128 = (type: "png" | "jpeg") => {
    if (!canvasRef2.current || !generated2) return;
    downloadCanvas(canvasRef2.current, "code128-barcode", type);
  };

  useEffect(() => {
    if (!createRequest) return;
    const runCreate = async () => {
      await generateBarcode();
    };
    void runCreate();
  }, [createRequest]);

  useEffect(() => {
    if (!data) {
      setGenerated(false);
      setError(null);
    }
  }, [data]);

  useEffect(() => {
    if (!code128Text) setGenerated2(false);
  }, [code128Text]);

  return (
    <div>
      <section className="flex min-w-0 flex-col overflow-hidden">
        <div className="flex flex-col items-start gap-3 border-b border-border/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Barcode className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold">PDF417 barcode</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">2.25 × 0.65 in · 675 × 195 px at 300 DPI</p>
            </div>
          </div>
          <span className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${isAdmin ? "bg-emerald-100 text-emerald-800" : "bg-muted text-muted-foreground"}`}>
            {isAdmin ? "Always free for admins" : "1 credit per generation"}
          </span>
        </div>

        <div className="flex flex-col p-3 sm:p-4">
          <div className="barcode-preview-frame relative flex min-h-[88px] w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/45 p-3 sm:min-h-[100px]">
            <canvas
              ref={canvasRef}
              className={generated ? "block h-auto w-full max-w-[675px]" : "hidden"}
              width={600}
              height={200}
              style={{ imageRendering: "pixelated" }}
            />
            {!generated && (
              <div className="text-center">
                <p className="text-sm font-semibold text-foreground">Your PDF417 preview will appear here</p>
                <p className="mt-1 text-xs text-muted-foreground">Complete the form above and select Create.</p>
                {error && <p role="alert" className="mt-3 text-xs font-medium text-destructive">{error}</p>}
              </div>
            )}
          </div>

          {generated && <div className="mt-3 flex flex-wrap justify-end gap-2"><Button size="sm" onClick={() => downloadBarcode("png")} className="gap-2 rounded-full"><Download className="h-3.5 w-3.5" />PNG</Button><Button variant="outline" size="sm" onClick={() => downloadBarcode("jpeg")} className="gap-2 rounded-full">JPEG</Button></div>}
        </div>
      </section>

      <details open className="group mx-auto w-full max-w-4xl overflow-hidden border-t border-border/70">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700">
              <Barcode className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold">Code 128 barcode</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Custom text format · no credits required</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden rounded-full bg-emerald-100 px-3 py-1.5 text-[11px] font-semibold text-emerald-800 sm:inline-flex">Always free</span>
            <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
          </div>
        </summary>
        <div className="border-t border-border/70 p-3 sm:p-4">

          <div className="barcode-preview-frame relative flex min-h-[88px] w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/45 p-3 sm:min-h-[100px]">
            <canvas
              ref={canvasRef2}
              className={generated2 ? "block h-auto max-h-32 w-full max-w-[500px] rounded-lg bg-white object-contain" : "hidden"}
              width={500}
              height={120}
              style={{ imageRendering: "pixelated" }}
            />
            {!generated2 && (
              <div className="text-center">
                <p className="text-sm font-semibold text-foreground">Create a custom Code 128 barcode</p>
                <p className="mt-1 text-xs text-muted-foreground">Enter text below to preview it.</p>
                {error && <p role="alert" className="mt-3 text-xs font-medium text-destructive">{error}</p>}
              </div>
            )}
          </div>

          <div className="mt-3">
            <label htmlFor="code128-text" className="mb-2 block text-xs font-semibold text-foreground">Text to encode</label>
            <textarea id="code128-text" value={code128Text} onChange={(e) => onCode128TextChange?.(e.target.value)} placeholder="Type or paste your text here…" className="min-h-20 w-full resize-y rounded-xl border border-input bg-card px-3.5 py-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-primary/10" rows={2} />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-muted-foreground">{generated2 ? "Preview ready" : `${code128Text.length} characters`}</div>
            {generated2 ? (
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={generateCode128} disabled={isGenerating} className="gap-2 rounded-full">Generate again</Button>
                <Button size="sm" onClick={() => downloadCode128("png")} className="gap-2 rounded-full"><Download className="h-3.5 w-3.5" />PNG</Button>
                <Button variant="outline" size="sm" onClick={() => downloadCode128("jpeg")} className="rounded-full">JPEG</Button>
              </div>
            ) : (
              <Button size="sm" onClick={generateCode128} disabled={!code128Text || isGenerating} className="gap-2 rounded-full px-5"><Sparkles className="h-3.5 w-3.5" />Create Code 128</Button>
            )}
          </div>
        </div>
      </details>
    </div>
  );
}
