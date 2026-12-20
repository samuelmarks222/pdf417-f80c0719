import { Link } from "react-router-dom";
import { useSiteSettings } from "@/contexts/useSiteSettings";

export function Footer() {
  const { settings } = useSiteSettings();

  return (
    <footer className="mt-auto border-t border-border/70 bg-white/70">
      <div className="container flex max-w-7xl flex-col items-center justify-between gap-3 py-5 text-center text-xs text-muted-foreground sm:flex-row sm:text-left">
        <span>{settings.footer_notice} © {new Date().getFullYear()}</span>
        <nav aria-label="Footer navigation" className="flex flex-wrap justify-center gap-x-4 gap-y-2 sm:justify-end">
          <Link to="/about" className="hover:text-primary">About</Link>
          <Link to="/contact" className="hover:text-primary">Contact</Link>
          <Link to="/privacy-policy" className="hover:text-primary">Privacy</Link>
          <Link to="/terms-of-service" className="hover:text-primary">Terms</Link>
          <Link to="/faq" className="hover:text-primary">FAQ</Link>
        </nav>
      </div>
    </footer>
  );
}
