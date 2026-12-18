export const vcamCryptoAssets = {
  BTC: { name: "Bitcoin (BTC)", network: "Bitcoin", setting: "vcam_crypto_btc_address" },
  LTC: { name: "Litecoin (LTC)", network: "Litecoin", setting: "vcam_crypto_ltc_address" },
  ETH: { name: "Ethereum (ETH)", network: "Ethereum (ERC-20)", setting: "vcam_crypto_eth_address" },
  USDT_TRC20: { name: "Tether (USDT)", network: "Tron (TRC-20)", setting: "vcam_crypto_usdt_trc20_address" },
  USDC_ERC20: { name: "USD Coin (USDC)", network: "Ethereum (ERC-20)", setting: "vcam_crypto_usdc_erc20_address" },
} as const;

export async function sha256Hex(value: string) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function randomHex(byteCount: number) {
  const bytes = crypto.getRandomValues(new Uint8Array(byteCount));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
