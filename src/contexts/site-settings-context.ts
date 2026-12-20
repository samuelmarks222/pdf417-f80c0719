import { createContext } from "react";

export interface SiteSettings {
  site_name: string;
  site_tagline: string;
  logo_url: string;
  favicon_url: string;
  meta_title: string;
  meta_description: string;
  meta_keywords: string;
  canonical_url: string;
  meta_robots: string;
  og_image_url: string;
  twitter_handle: string;
  hero_badge: string;
  hero_title: string;
  hero_highlight: string;
  hero_description: string;
  footer_notice: string;
  crypto_btc_address: string;
  crypto_ltc_address: string;
  crypto_eth_address: string;
  crypto_usdt_trc20_address: string;
  crypto_usdc_erc20_address: string;
}

export const defaultSiteSettings: SiteSettings = {
  site_name: "PDF417.LIVE",
  site_tagline: "",
  logo_url: "",
  favicon_url: "",
  meta_title: "US Driver's License Barcode Generator | PDF417.LIVE",
  meta_description: "PDF417.LIVE is an online PDF417 AAMVA barcode generator for creating and customizing US Driver's License PDF417 barcodes. Simple, fast and easy to use.",
  meta_keywords: "PDF417 barcode generator, US driver's license barcode generator, PDF417 generator online, AAMVA PDF417 barcode, online PDF417 generator",
  canonical_url: "https://pdf417.live",
  meta_robots: "index,follow",
  og_image_url: "",
  twitter_handle: "",
  hero_badge: "PDF417 BARCODE GENERATOR · USA & CANADA",
  hero_title: "US Driver's License Barcode Generator",
  hero_highlight: "",
  hero_description: "Create and customize PDF417 AAMVA barcode data for US Driver's License formats with PDF417.LIVE, an easy-to-use online barcode generation platform.",
  footer_notice: "For educational and testing use only.",
  crypto_btc_address: "",
  crypto_ltc_address: "",
  crypto_eth_address: "",
  crypto_usdt_trc20_address: "",
  crypto_usdc_erc20_address: "",
};

export interface SiteSettingsContextValue {
  settings: SiteSettings;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<boolean>;
}

export const SiteSettingsContext = createContext<SiteSettingsContextValue>({
  settings: defaultSiteSettings,
  loading: true,
  error: null,
  refresh: async () => false,
});
