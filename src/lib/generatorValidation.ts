import { AAMVAData } from "./aamvaData";
import { isWashingtonAuditRevision, StateFieldConfig } from "./stateConfigs";
import { generateICN, isValidColoradoAuditInfo, isValidWashingtonAuditInfo } from "./documentGenerators";

type DateFormat = StateFieldConfig["dateFormat"];

export type CalculatedField = "dlNumber" | "dd" | "icn" | "auditInfo";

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
  if (field === "dlNumber" && data.stateCode === "MI") {
    if (!data.lastName.trim()) return "DL number calculation error. Incorrect Last name!";
    if (!(data.firstName.trim() || data.firstMiddleName.split(",", 1)[0].trim())) return "DL number calculation error. Incorrect First name!";
    if (!isValidGeneratorDate(data.dateOfBirth, dateFormat)) return "DL number calculation error. Incorrect birth date!";
  }

  if (field === "dlNumber" && data.stateCode === "NJ" && !data.lastName.trim()) {
    return "DL number calculation error. Incorrect Last name!";
  }
  if (field === "dlNumber" && data.stateCode === "KY" && !/^[A-Z]/i.test(data.lastName.trim())) {
    return "DL number calculation error. Incorrect Last name!";
  }
  if (field === "dlNumber" && data.stateCode === "IL" && !/^[A-Z]/i.test(data.lastName.trim())) {
    return "DL number calculation error. Last Name is not specified!";
  }

  if (field === "dd") {
    if (["AK", "CA", "CT", "DE", "FL", "HI", "IL", "KY", "NJ"].includes(data.stateCode) && !isValidGeneratorDate(data.issueDate, dateFormat)) {
      return "DD calculation error. Incorrect issue date!";
    }
    if (data.stateCode === "MO" && !isValidGeneratorDate(data.issueDate, dateFormat)) {
      return "DD calculation error. Incorrect issue date!";
    }
    if (data.stateCode === "WA" && isWashingtonAuditRevision(data.revisionId)) {
      if (!isValidGeneratorDate(data.issueDate, dateFormat)) return "DD calculation error. Incorrect issue date!";
      if (!/^WDL[A-Z0-9]{8}B$/.test(data.licenseNumber)) return "DD calculation error. Incorrect DL Number!";
      if (!isValidWashingtonAuditInfo(data.auditInfo, data.revisionId)) return "DD calculation error. Incorrect Audit info!";

      const month = dateFormat === "YYYYMMDD" ? data.issueDate.slice(4, 6) : data.issueDate.slice(0, 2);
      const day = dateFormat === "YYYYMMDD" ? data.issueDate.slice(6, 8) : data.issueDate.slice(2, 4);
      const year = dateFormat === "YYYYMMDD" ? data.issueDate.slice(2, 4) : data.issueDate.slice(6, 8);
      if (data.auditInfo.slice(1, 7) !== `${month}${day}${year}`) {
        return "DD calculation error. Audit info does not match issue date!";
      }
    }
    if (data.stateCode === "YT" && !data.licenseNumber.replace(/\D/g, "")) {
      return "DD calculation error. Incorrect DL Number!";
    }
  }

  if (field === "auditInfo" && data.stateCode === "WA" && isWashingtonAuditRevision(data.revisionId) &&
      !isValidGeneratorDate(data.issueDate, dateFormat)) {
    return "Audit info calculation error. Incorrect issue date!";
  }
  if (field === "auditInfo" && data.stateCode === "CO" && !isValidGeneratorDate(data.issueDate, dateFormat)) {
    return "Audit info calculation error. Incorrect issue date!";
  }

  if (field === "icn") {
    if (data.stateCode === "MI") {
      if (!data.licenseNumber.trim()) return "ICN calculation error. Incorrect DL Number!";
      if (!isValidGeneratorDate(data.dateOfBirth, dateFormat)) return "ICN calculation error. Incorrect birth date!";
      if (!isValidGeneratorDate(data.issueDate, dateFormat)) return "ICN calculation error. Incorrect issue date!";
    }
    if (["AL", "CA", "HI"].includes(data.stateCode) && !isValidGeneratorDate(data.issueDate, dateFormat)) {
      return "ICN calculation error. Incorrect issue date!";
    }
    if (data.stateCode === "MO" && !isValidGeneratorDate(data.issueDate, dateFormat)) {
      return "ICN calculation error. Incorrect issue date!";
    }
    if (data.stateCode === "MO" && !/^[A-Z]\d{9}$/i.test(data.licenseNumber)) {
      return "ICN calculation error. Incorrect DL Number!";
    }
    if (data.stateCode === "NC" && !/^00000\d{7}$/.test(data.licenseNumber)) {
      return "ICN calculation error. Incorrect DL Number!";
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
    if (data.stateCode === "IL" && !/^[A-Z0-9]{12}$/i.test(data.licenseNumber.replace(/[^A-Z0-9]/gi, ""))) {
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
  if (data.stateCode === "NJ") {
    if (!isValidGeneratorDate(data.issueDate, dateFormat)) {
      missing.push(`Valid issue date (${dateFormat})`);
    } else {
      const month = Number(dateFormat === "YYYYMMDD" ? data.issueDate.slice(4, 6) : data.issueDate.slice(0, 2));
      const day = Number(dateFormat === "YYYYMMDD" ? data.issueDate.slice(6, 8) : data.issueDate.slice(2, 4));
      const year = Number(dateFormat === "YYYYMMDD" ? data.issueDate.slice(0, 4) : data.issueDate.slice(4, 8));
      const dayOfYear = Math.floor((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 0)) / 86400000)
        .toString()
        .padStart(3, "0");
      const option1 = data.option1.trim().toUpperCase() || "WV";
      const prefix = `${option1}${year}${dayOfYear}0000`;
      const suffix = data.documentDiscriminator.slice(prefix.length);
      if (!data.documentDiscriminator.startsWith(prefix) || !/^\d{4}$/.test(suffix)) {
        missing.push("Valid DD");
      }
    }
  }
  if (data.stateCode === "MO") {
    const validIssueDate = isValidGeneratorDate(data.issueDate, dateFormat);
    const validLicenseNumber = /^[A-Z]\d{9}$/i.test(data.licenseNumber);
    if (!validIssueDate) missing.push(`Valid issue date (${dateFormat})`);
    if (!validLicenseNumber) missing.push("Valid DL number");

    if (validIssueDate) {
      const shortYear = dateFormat === "YYYYMMDD" ? data.issueDate.slice(2, 4) : data.issueDate.slice(6, 8);
      if (!new RegExp(`^${shortYear}14\\d{4}00\\d{2}$`).test(data.documentDiscriminator)) {
        missing.push("Valid DD");
      }
    }
    if (validIssueDate && validLicenseNumber &&
        data.inventoryControlNumber !== generateICN("MO", data.licenseNumber, data.issueDate)) {
      missing.push("Valid ICN");
    }
  }
  if (data.stateCode === "NC") {
    const validDlNumber = /^00000\d{7}$/.test(data.licenseNumber);
    if (!validDlNumber) missing.push("Valid DL number");
    if (!/^\d{10}$/.test(data.documentDiscriminator)) missing.push("Valid DD");
    if (!validDlNumber || !data.inventoryControlNumber.startsWith(`${data.licenseNumber}NC`) ||
        !/^[A-Z0-9]{4}01$/.test(data.inventoryControlNumber.slice(data.licenseNumber.length + 2))) {
      missing.push("Valid ICN");
    }
  }
  if (data.stateCode === "CO") {
    if (!/^\d{7}$/.test(data.documentDiscriminator)) missing.push("Valid 7-digit DD");
    if (!isValidColoradoAuditInfo(data.auditInfo, data.issueDate)) missing.push("Valid Colorado audit info");
  }
  if (data.stateCode === "FL") {
    if (!isValidGeneratorDate(data.issueDate, dateFormat)) {
      missing.push(`Valid issue date (${dateFormat})`);
    } else {
      const issueDateYYMMDD = dateFormat === "YYYYMMDD"
        ? `${data.issueDate.slice(2, 4)}${data.issueDate.slice(4, 8)}`
        : `${data.issueDate.slice(6, 8)}${data.issueDate.slice(0, 4)}`;
      if (!new RegExp(`^[A-Z]\\d{2}${issueDateYYMMDD}\\d{4}$`).test(data.documentDiscriminator)) {
        missing.push("Valid DD matching issue date");
      }
    }
  }
  if (data.stateCode === "KY") {
    if (!/^[A-Z]\d{8}$/i.test(data.licenseNumber) ||
        data.licenseNumber[0].toUpperCase() !== data.lastName.trim()[0]?.toUpperCase()) {
      missing.push("Valid DL number matching last name");
    }
    if (!/^04601\d{11}$/.test(data.inventoryControlNumber)) missing.push("Valid ICN");
    if (!isValidGeneratorDate(data.issueDate, dateFormat)) {
      missing.push(`Valid issue date (${dateFormat})`);
    } else {
      const issueDateYYYYMMDD = dateFormat === "YYYYMMDD"
        ? data.issueDate
        : `${data.issueDate.slice(4, 8)}${data.issueDate.slice(0, 4)}`;
      if (!new RegExp(`^${issueDateYYYYMMDD}\\d{8} 01111$`).test(data.documentDiscriminator)) {
        missing.push("Valid DD matching issue date");
      }
    }
  }
  if (data.stateCode === "IL") {
    if (!/^[A-Z]\d{11}$/i.test(data.licenseNumber) ||
        data.licenseNumber[0].toUpperCase() !== data.lastName.trim()[0]?.toUpperCase()) {
      missing.push("Valid DL number matching last name");
    }
    if (!isValidGeneratorDate(data.issueDate, dateFormat)) {
      missing.push(`Valid issue date (${dateFormat})`);
    } else {
      const issueDateYYYYMMDD = dateFormat === "YYYYMMDD"
        ? data.issueDate
        : `${data.issueDate.slice(4, 8)}${data.issueDate.slice(0, 4)}`;
      if (!new RegExp(`^${issueDateYYYYMMDD}\\d{3}[A-Z]{2}\\d{4}$`).test(data.documentDiscriminator)) {
        missing.push("Valid DD matching issue date");
      }
    }
    const cleanLicenseNumber = data.licenseNumber.replace(/[^A-Z0-9]/gi, "");
    if (!new RegExp(`^${cleanLicenseNumber}[A-Z0-9]{6}01$`, "i").test(data.inventoryControlNumber)) {
      missing.push("Valid ICN matching DL number");
    }
  }
  if (data.stateCode === "WA" && isWashingtonAuditRevision(data.revisionId)) {
    if (!isValidGeneratorDate(data.issueDate, dateFormat)) missing.push(`Valid issue date (${dateFormat})`);
    if (!/^WDL[A-Z0-9]{8}B$/.test(data.licenseNumber)) missing.push("Valid DL number");
    if (!isValidWashingtonAuditInfo(data.auditInfo, data.revisionId)) missing.push("Valid audit info");
    else {
      const month = dateFormat === "YYYYMMDD" ? data.issueDate.slice(4, 6) : data.issueDate.slice(0, 2);
      const day = dateFormat === "YYYYMMDD" ? data.issueDate.slice(6, 8) : data.issueDate.slice(2, 4);
      const year = dateFormat === "YYYYMMDD" ? data.issueDate.slice(2, 4) : data.issueDate.slice(6, 8);
      if (data.auditInfo.slice(1, 7) !== `${month}${day}${year}`) missing.push("Audit info matching issue date");
    }
    if (data.documentDiscriminator !== `${data.licenseNumber}${data.auditInfo}`) missing.push("Valid DD");
  }

  return missing;
}
