import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { CheckCircle, Shield, Zap, Database, Shuffle, Code, Download, Smartphone } from "lucide-react";
import { Link } from "react-router-dom";

const featuresList = [
  {
    icon: Shield,
    title: "Structured AAMVA-style fields",
    description: "Use the application's structured field workflows for supported formats. Always confirm requirements with the system owner; PDF417.LIVE is not an issuing authority or certification body.",
  },
  {
    icon: Smartphone,
    title: "Preview before download",
    description: "Review the rendered PDF417 preview before downloading it. Scanner results depend on the data, image quality, reader, and receiving system.",
  },
  {
    icon: Zap,
    title: "Instant Generation",
    description: "No server-side processing needed. Barcodes are generated instantly in your browser using state-of-the-art encoding algorithms.",
  },
  {
    icon: Shuffle,
    title: "Random Data Generator",
    description: "Use our built-in random data generator to quickly fill in test data. Generate random names, addresses, dates, and document numbers.",
  },
  {
    icon: Database,
    title: "Available state formats",
    description: "Browse the U.S. states, District of Columbia, and Canadian formats currently configured in the application, including available revisions.",
  },
  {
    icon: Code,
    title: "Document Discriminator",
    description: "Automatically generate correct Document Discriminator and Inventory Control Number values with our built-in generators.",
  },
  {
    icon: CheckCircle,
    title: "Revision-aware fields",
    description: "Select a configured revision and review the fields used by that workflow. A generated test barcode is not an official REAL ID credential.",
  },
  {
    icon: Download,
    title: "Download as PNG",
    description: "Download the generated preview as PNG or JPEG for authorized testing, documentation, or development workflows.",
  },
];

const Features = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      
      <main className="flex-1 py-12 sm:py-16">
        <div className="container max-w-7xl">
          <div className="mb-12 max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Barcode workspace</p>
            <h1 className="mb-4 mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              PDF417 Barcode Generator Features
            </h1>
            <p className="max-w-2xl text-muted-foreground">
              Explore the tools available in this PDF417 and Code 128 barcode generator, including U.S. state formats, previews, and PNG downloads.
            </p>
            <nav aria-label="Related pages" className="mt-5 flex flex-wrap gap-4 text-sm font-semibold">
              <Link to="/generator" className="text-primary underline-offset-4 hover:underline">Open the barcode generator</Link>
              <Link to="/states" className="text-primary underline-offset-4 hover:underline">Browse available state formats</Link>
            </nav>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 max-sm:-mx-4">
            {featuresList.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <Card 
                  key={index}
                  className="rounded-2xl border-border/80 bg-white p-6 shadow-[0_8px_28px_rgba(39,70,61,0.04)] transition-all group-hover:-translate-y-0.5 group-hover:border-primary/40 max-sm:rounded-none"
                >
                  <Icon className="h-10 w-10 text-primary mb-4 group-hover:scale-110 transition-transform" />
                  <h3 className="mb-2 text-lg font-bold">{feature.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {feature.description}
                  </p>
                </Card>
              );
            })}
          </div>

          {/* Technical Details */}
          <div className="mt-16">
            <div className="text-center mb-12">
              <h2 className="mb-4 text-2xl font-bold">Technical Details</h2>
              <div className="section-divider max-w-md mx-auto" />
            </div>

            <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto max-sm:-mx-4">
              <Card className="rounded-2xl border-border/80 bg-white p-6 max-sm:rounded-none">
                <h4 className="mb-4 font-semibold">AAMVA Field Support</h4>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>• DAQ - Customer ID Number (License Number)</li>
                  <li>• DCS - Customer Family Name</li>
                  <li>• DAC - Customer First Name</li>
                  <li>• DAD - Customer Middle Name</li>
                  <li>• DBB - Date of Birth</li>
                  <li>• DBC - Sex</li>
                  <li>• DAY - Eye Color</li>
                  <li>• DAU - Height</li>
                  <li>• DAG/DAH - Street Address</li>
                  <li>• DAI - City</li>
                  <li>• DAJ - State</li>
                  <li>• DAK - Postal Code</li>
                  <li>• DCF - Document Discriminator</li>
                  <li>• DCK - Inventory Control Number</li>
                  <li>• DDA - Compliance Type</li>
                </ul>
              </Card>

              <Card className="rounded-2xl border-border/80 bg-white p-6 max-sm:rounded-none">
                <h4 className="mb-4 font-semibold">Barcode Specifications</h4>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>• Format: PDF417</li>
                  <li>• Error Correction Level: 5</li>
                  <li>• Columns: 10</li>
                  <li>• Row Multiplier: 2x</li>
                  <li>• Encoding: ASCII with AAMVA delimiters</li>
                  <li>• AAMVA Versions: 08, 09, 10</li>
                  <li>• Output: PNG (transparent background available)</li>
                  <li>• Resolution: High-DPI (2x scale)</li>
                </ul>
              </Card>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Features;
