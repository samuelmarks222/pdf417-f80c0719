import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, ExternalLink } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import seoPages from "@/content/seo-pages.json";

type SeoPage = {
  path: string;
  kind: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  sections?: { heading: string; paragraphs: string[] }[];
  faqs?: { question: string; answer: string }[];
  cta?: { label: string; path: string };
  externalCta?: { label: string; href: string };
};

const allSeoPages = seoPages as SeoPage[];

const learnPages = allSeoPages.filter((page) => page.kind === "article");

function PageLink({ page }: { page: SeoPage }) {
  return (
    <Link to={page.path} className="group rounded-2xl border border-border bg-card p-5 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">{page.kind === "article" ? "Guide" : "Resource"}</p>
      <h2 className="mt-2 text-lg font-bold tracking-tight text-foreground group-hover:text-primary">{page.h1}</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{page.description}</p>
      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">Read the guide <ArrowRight className="h-4 w-4" /></span>
    </Link>
  );
}

export default function SeoContentPage({ page }: { page: SeoPage }) {
  const isBlog = page.kind === "blog";
  const isFaq = page.kind === "faq" || page.faqs;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <article className="container max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
            {page.kind === "article" ? "PDF417.LIVE learning center" : "PDF417.LIVE resource"}
          </p>
          <h1 className="mt-3 max-w-3xl text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">{page.h1}</h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-muted-foreground">{page.intro}</p>

          {page.sections?.map((section) => (
            <section key={section.heading} className="mt-10">
              <h2 className="text-2xl font-bold tracking-tight text-foreground">{section.heading}</h2>
              <div className="mt-3 space-y-4 text-base leading-7 text-muted-foreground">
                {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              </div>
            </section>
          ))}

          {isFaq && page.faqs && (
            <section className="mt-10 space-y-3" aria-label="Frequently asked questions">
              {page.faqs.map((faq) => (
                <details key={faq.question} className="group rounded-2xl border border-border bg-card px-5 py-4">
                  <summary className="cursor-pointer list-none pr-8 text-base font-bold text-foreground [&::-webkit-details-marker]:hidden">{faq.question}</summary>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">{faq.answer}</p>
                </details>
              ))}
            </section>
          )}

          {isBlog && (
            <section className="mt-10" aria-label="PDF417 learning guides">
              <div className="mb-5 flex items-center gap-2 text-primary"><BookOpen className="h-5 w-5" /><h2 className="text-2xl font-bold tracking-tight text-foreground">Browse the learning guides</h2></div>
              <div className="grid gap-4 sm:grid-cols-2">{learnPages.map((item) => <PageLink key={item.path} page={item} />)}</div>
            </section>
          )}

          <div className="mt-12 flex flex-wrap gap-3">
            {page.cta && <Link to={page.cta.path} className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground transition hover:opacity-90">{page.cta.label}<ArrowRight className="h-4 w-4" /></Link>}
            {page.externalCta && <a href={page.externalCta.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground transition hover:opacity-90">{page.externalCta.label}<ExternalLink className="h-4 w-4" /></a>}
            <Link to="/blog" className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-3 text-sm font-bold text-foreground transition hover:border-primary/40 hover:text-primary">Explore PDF417 guides</Link>
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
}
