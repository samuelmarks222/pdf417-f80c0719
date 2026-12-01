import { AAMVAData } from "./aamvaData";
import { StateFieldConfig } from "./stateConfigs";

type DateFormat = StateFieldConfig["dateFormat"];

function isValidDate(value: string, dateFormat: DateFormat): boolean {
  if (!/^\d{8}$/.test(value)) return false;

  const year = Number(dateFormat === "YYYYMMDD" ? value.slice(0, 4) : value.slice(4, 8));
  const month = Number(dateFormat === "YYYYMMDD" ? value.slice(4, 6) : value.slice(0, 2));
  const day = Number(dateFormat === "YYYYMMDD" ? value.slice(6, 8) : value.slice(2, 4));
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;

  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function getMissingBarcodeFields(data: AAMVAData, dateFormat: DateFormat = "MMDDYYYY"): string[] {
  const firstName = data.firstName.trim() || data.firstMiddleName.split(",", 1)[0].trim();
  const missing: string[] = [];

  if (!firstName) missing.push("First name");
  if (!data.lastName.trim()) missing.push("Last name");
  if (!isValidDate(data.dateOfBirth, dateFormat)) missing.push(`Valid birth date (${dateFormat})`);

  return missing;
}
