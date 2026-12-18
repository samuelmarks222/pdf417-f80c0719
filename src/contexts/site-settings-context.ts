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
  vcam_crypto_btc_address: string;
  vcam_crypto_ltc_address: string;
  vcam_crypto_eth_address: string;
  vcam_crypto_usdt_trc20_address: string;
  vcam_crypto_usdc_erc20_address: string;
}

export const defaultSiteSettings: SiteSettings = {
  site_name: "PDF417.LIVE",
  site_tagline: "",
  logo_url: "",
  favicon_url: "",
  meta_title: "PDF417 Barcode Generator for USA & Canada | PDF417.LIVE",
  meta_description: "Use PDF417.LIVE as an online PDF417 barcode generator for USA and Canada formats. Browse U.S. state and Canadian provincial formats, preview barcodes, and download PNGs. Code 128 is free.",
  meta_keywords: "PDF417 barcode generator, barcode generator, USA barcode generator, Canada barcode generator, USA PDF417 generator, Canada PDF417 generator, AAMVA PDF417, U.S. state barcode formats, Canadian provincial barcode formats, Code 128 barcode generator",
  canonical_url: "https://pdf417.live",
  meta_robots: "index,follow",
  og_image_url: "",
  twitter_handle: "",
  hero_badge: "PDF417 BARCODE GENERATOR · USA & CANADA",
  hero_title: "PDF417 Barcode Generator for USA & Canada",
  hero_highlight: "",
  hero_description: "Create PDF417 barcode previews for USA and Canada formats. Explore U.S. state and Canadian provincial formats, review a preview, and export a PNG for educational and testing use.",
  footer_notice: "For educational and testing use only.",
  crypto_btc_address: "",
  crypto_ltc_address: "",
  crypto_eth_address: "",
  crypto_usdt_trc20_address: "",
  crypto_usdc_erc20_address: "",
  vcam_crypto_btc_address: "",
  vcam_crypto_ltc_address: "",
  vcam_crypto_eth_address: "",
  vcam_crypto_usdt_trc20_address: "",
  vcam_crypto_usdc_erc20_address: "",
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
