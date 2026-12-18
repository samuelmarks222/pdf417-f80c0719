import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowRight,
  Camera,
  Check,
  CloudDownload,
  MonitorPlay,
  Radio,
  ShieldCheck,
  Smartphone,
  Video,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { VcamSubscriptionPanel } from "@/components/VcamSubscriptionPanel";
import { Button } from "@/components/ui/button";

const features = [
  {
    icon: Camera,
    title: "Publish from your phone",
    description: "Use the Android camera and microphone to send a live feed to your RTMP destination.",
  },
  {
    icon: Radio,
    title: "Watch incoming streams",
    description: "Play supported RTMP, RTSP, and HLS streams with playback and reconnect controls.",
  },
  {
    icon: Smartphone,
    title: "Preview and switch cameras",
    description: "Check the local camera preview and switch between front and back cameras while publishing.",
  },
  {
    icon: ShieldCheck,
    title: "Prepaid, manually verified",
    description: "Choose a fixed access term, pay once with supported crypto, and activate after admin verification.",
  },
  {
    icon: MonitorPlay,
    title: "Use with OBS",
    description: "Route VCAM PRO's RTMP output through an RTMP server configured for OBS ingest. This is a stream connection, not direct control of OBS.",
  },
];

const VcamPro = () => {
  useEffect(() => {
    document.title = "VCAM PRO | Live Camera Streaming for Android";

    let description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!description) {
      description = document.createElement("meta");
      description.name = "description";
      document.head.appendChild(description);
    }
    description.content = "Explore VCAM PRO for Android: live camera publishing, incoming stream playback, prepaid access plans, and secure APK downloads.";

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = "https://pdf417.live/vcam-pro";
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#f5f7fc]">
      <Header />

      <main className="flex-1">
        <section className="relative isolate overflow-hidden bg-[#101629] text-white">
          <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
            <div className="absolute -left-32 top-12 h-96 w-96 rounded-full bg-blue-500/20 blur-[100px]" />
            <div className="absolute -right-20 top-0 h-[34rem] w-[34rem] rounded-full bg-indigo-400/20 blur-[120px]" />
            <div className="absolute inset-0 opacity-[0.12] [background-image:radial-gradient(#b8c5ff_0.7px,transparent_0.7px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_90%)]" />
          </div>

          <div className="container grid max-w-7xl items-center gap-8 py-12 sm:gap-12 sm:py-16 lg:grid-cols-[0.9fr_1.1fr] lg:py-20">
            <div className="relative z-10 max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/20 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-blue-100">
                <Video className="h-4 w-4 text-cyan-300" />
                A separate Android product
              </span>
              <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
                VCAM <span className="text-cyan-300">PRO</span>
              </h1>
              <p className="mt-4 max-w-xl text-lg font-semibold leading-7 text-white/90 sm:text-xl">
                Live camera streaming and incoming playback, built for Android.
              </p>
              <p className="mt-4 max-w-xl text-sm leading-7 text-blue-100/80 sm:text-base">
                Publish a camera and microphone feed to an RTMP endpoint, preview streams on your device, and manage prepaid access from one dedicated page.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild size="lg" className="h-12 rounded-xl bg-cyan-300 px-5 font-bold text-slate-950 hover:bg-cyan-200">
                  <a href="#vcam-pro-access">
                    View access plans
                    <ArrowDown className="ml-2 h-4 w-4" />
                  </a>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 rounded-xl border-white/20 bg-white/5 px-5 text-white hover:bg-white/10 hover:text-white">
                  <Link to="/account">Open profile</Link>
                </Button>
              </div>

              <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-xs font-semibold text-blue-100/80">
                <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-emerald-300" /> One-time prepaid plans</span>
                <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-emerald-300" /> Camera and stream controls</span>
                <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-emerald-300" /> OBS workflows via RTMP</span>
                <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-emerald-300" /> Secure APK downloads</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[650px]">
              <img
                src="/images/vcampro-stream-illustration.svg"
                alt="Illustration of the VCAM PRO Android camera sending an RTMP stream to a desktop player"
                className="h-auto w-full drop-shadow-[0_32px_70px_rgba(0,0,0,0.28)]"
              />
            </div>
          </div>
        </section>

        <section className="container max-w-7xl py-12 sm:py-16">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Made for mobile streaming</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              A focused toolkit for live video
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
              VCAM PRO lives on its own page, separate from the PDF417 barcode tools and credit purchases.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, description }) => (
              <article key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_10px_30px_rgba(25,42,78,0.05)]">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-700">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-950">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-white p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                <CloudDownload className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-bold text-slate-950">Purchase on the website, activate in the app</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  After payment approval, create a one-time activation code and get a time-limited APK download on this page.
                </p>
              </div>
            </div>
            <a href="#vcam-pro-access" className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-blue-700 hover:text-blue-900">
              See prepaid access <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </section>

        <section id="vcam-pro-access" className="scroll-mt-24 border-t border-slate-200 bg-[#eef2fa] py-10 sm:py-14">
          <div className="container max-w-6xl">
            <div className="mx-auto mb-7 max-w-2xl text-center">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">VCAM PRO + OBS</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Connect your Android camera to an OBS workflow</h2>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                VCAM PRO sends camera video and microphone audio from Android to an RTMP endpoint. Configure OBS to receive that stream through a compatible RTMP server or ingest setup.
              </p>
            </div>
            <VcamSubscriptionPanel />
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default VcamPro;
