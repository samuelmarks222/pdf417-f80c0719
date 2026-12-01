import { AAMVAData } from "./aamvaData";
import { StateFieldConfig } from "./stateConfigs";

type DateFormat = StateFieldConfig["dateFormat"];

export type CalculatedField = "dlNumber" | "dd" | "icn";

export function isValidGeneratorDate(value: string, dateFormat: DateFormat = "MMDDYYYY"): boolean {
  if (!/^\d{8}$/.test(value)) return false;

  const year = Number(dateFormat === "YYYYMMDD" ? value.slice(0, 4) : value.slice(4, 8));
  const month = Number(dateFormat === "YYYYMMDD" ? value.slice(4, 6) : value.slice(0, 2));
  const day = Number(dateFormat === "YYYYMMDD" ? value.slice(6, 8) : value.slice(2, 4));
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;

  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function getCalculatorPrerequisiteError(
  field: CalculatedField,
  data: AAMVAData,
  dateFormat: DateFormat = "MMDDYYYY",
): string | null {
  if (field === "dlNumber" && data.stateCode === "CT" && !isValidGeneratorDate(data.dateOfBirth, dateFormat)) {
    return "DL number calculation error. Incorrect birth date!";
  }

  if (field === "dlNumber" && data.stateCode === "NJ" && !data.lastName.trim()) {
    return "DL number calculation error. Incorrect Last name!";
  }

  if (field === "dd") {
    if (["AK", "CA", "CT", "DE", "HI", "NJ"].includes(data.stateCode) && !isValidGeneratorDate(data.issueDate, dateFormat)) {
      return "DD calculation error. Incorrect issue date!";
    }
    if (data.stateCode === "NJ" && !data.option1.trim()) {
      return "DD calculation error. Incorrect Option 1!";
    }
    if (data.stateCode === "YT" && !data.licenseNumber.replace(/\D/g, "")) {
      return "DD calculation error. Incorrect DL Number!";
    }
  }

  if (field === "icn") {
    if (["AL", "CA", "HI"].includes(data.stateCode) && !isValidGeneratorDate(data.issueDate, dateFormat)) {
      return "ICN calculation error. Incorrect issue date!";
    }
    if (["AL", "CA", "NE"].includes(data.stateCode) && !data.licenseNumber.replace(/[^A-Z0-9]/gi, "")) {
      return "ICN calculation error. Incorrect DL Number!";
    }
    if (data.stateCode === "NJ" && !data.lastName.trim()) {
      return "ICN calculation error. Incorrect Last name!";
    }
    if (data.stateCode === "CT" && !data.licenseNumber.trim()) {
      return "ICN calculation error. Incorrect DL Number!";
    }
  }

  return null;
}

export function getMissingBarcodeFields(data: AAMVAData, dateFormat: DateFormat = "MMDDYYYY"): string[] {
  const firstName = data.firstName.trim() || data.firstMiddleName.split(",", 1)[0].trim();
  const missing: string[] = [];

  if (!firstName) missing.push("First name");
  if (!data.lastName.trim()) missing.push("Last name");
  if (!isValidGeneratorDate(data.dateOfBirth, dateFormat)) missing.push(`Valid birth date (${dateFormat})`);

  return missing;
}
