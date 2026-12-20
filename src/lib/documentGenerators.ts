// State-specific Document Discriminator (DD/DCF) and Inventory Control Number (ICN/DCK) generators
// Based on AAMVA CDS specifications and real jurisdiction barcode calibration sheets
// DCF = Document Discriminator (unique per card issuance)
// DCK = Inventory Control Number (card production tracking / 1D barcode)
import { isWashingtonAuditRevision } from "./stateConfigs";

const randomNum = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const padZero = (num: number, len: number = 2) => num.toString().padStart(len, "0");
const randomLetter = () => String.fromCharCode(65 + randomNum(0, 25));
const randomLetters = (n: number) => Array.from({ length: n }, randomLetter).join("");
const randomDigits = (n: number) => Array.from({ length: n }, () => randomNum(0, 9)).join("");
const randomAlphanumeric = (n: number) => Array.from({ length: n }, () => "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"[randomNum(0, 35)]).join("");
export const generateNewHampshireIdentifier = () => `${randomDigits(3)}00000${randomDigits(8)}`;

// Parse issue date components from MMDDYYYY format
function parseDateParts(issueDate?: string) {
  const now = new Date();
  let month = padZero(now.getMonth() + 1);
  let day = padZero(now.getDate());
  let year = now.getFullYear().toString();
  let shortYear = year.substring(2);
  let dayOfYear = padZero(Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 86400000), 3);

  if (issueDate && issueDate.length === 8) {
    month = issueDate.substring(0, 2);
    day = issueDate.substring(2, 4);
    year = issueDate.substring(4, 8);
    shortYear = year.substring(2);
    const issueYear = Number(year);
    const issueMonth = Number(month);
    const issueDay = Number(day);
    const issueTimestamp = Date.UTC(issueYear, issueMonth - 1, issueDay);
    const parsedDate = new Date(issueTimestamp);

    if (
      Number.isFinite(issueTimestamp) &&
      parsedDate.getUTCFullYear() === issueYear &&
      parsedDate.getUTCMonth() === issueMonth - 1 &&
      parsedDate.getUTCDate() === issueDay
    ) {
      dayOfYear = padZero(Math.floor((issueTimestamp - Date.UTC(issueYear, 0, 0)) / 86400000), 3);
    }
  }

  return { month, day, year, shortYear, dayOfYear };
}

function isValidIssueDate(issueDate?: string): boolean {
  if (!issueDate || !/^\d{8}$/.test(issueDate)) return false;

  const month = Number(issueDate.substring(0, 2));
  const day = Number(issueDate.substring(2, 4));
  const year = Number(issueDate.substring(4, 8));
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;

  const parsedDate = new Date(0);
  parsedDate.setUTCFullYear(year, month - 1, day);
  return parsedDate.getUTCFullYear() === year &&
    parsedDate.getUTCMonth() === month - 1 &&
    parsedDate.getUTCDate() === day;
}

function normalizeDateToYYYYMMDD(
  value?: string,
  dateFormat: "MMDDYYYY" | "YYYYMMDD" = "MMDDYYYY",
): string {
  if (!value || !/^\d{8}$/.test(value)) return "";
  const yyyyMmDd = dateFormat === "YYYYMMDD"
    ? value
    : `${value.slice(4, 8)}${value.slice(0, 2)}${value.slice(2, 4)}`;
  const year = Number(yyyyMmDd.slice(0, 4));
  const month = Number(yyyyMmDd.slice(4, 6));
  const day = Number(yyyyMmDd.slice(6, 8));
  if (year < 1 || month < 1 || month > 12 || day < 1) return "";
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? yyyyMmDd
    : "";
}

export function generateWashingtonAuditInfo(issueDate?: string, revisionId?: string): string {
  if (!isValidIssueDate(issueDate)) return "";
  const { month, day, year } = parseDateParts(issueDate);
  const prefix = revisionId === "WA_2025" ? "P" : randomLetter();
  return `${prefix}${month}${day}${year.substring(2)}${randomDigits(6)}`;
}

export function isValidWashingtonAuditInfo(auditInfo: string, revisionId?: string): boolean {
  return revisionId === "WA_2025"
    ? /^P\d{12}$/.test(auditInfo)
    : revisionId === "WA_2019" && /^[A-Z]\d{12}$/.test(auditInfo);
}

function getColoradoAuditDate(issueDate?: string): string {
  if (!isValidIssueDate(issueDate)) return "";
  const { month, day, year } = parseDateParts(issueDate);
  const nextDate = new Date(0);
  nextDate.setUTCFullYear(Number(year), Number(month) - 1, Number(day) + 1);
  return `${padZero(nextDate.getUTCMonth() + 1)}${padZero(nextDate.getUTCDate())}${String(nextDate.getUTCFullYear()).slice(-2)}`;
}

export function generateColoradoAuditInfo(issueDate?: string): string {
  const auditDate = getColoradoAuditDate(issueDate);
  return auditDate ? `CODL_0_${auditDate}_${randomDigits(5)}` : "";
}

export function isValidColoradoAuditInfo(auditInfo: string, issueDate?: string): boolean {
  const auditDate = getColoradoAuditDate(issueDate);
  const match = /^CODL_0_(\d{6})_\d{5}$/.exec(auditInfo);
  return Boolean(auditDate && match?.[1] === auditDate);
}

// ===================== DOCUMENT DISCRIMINATOR (DD / DCF) =====================
// Based on real barcode calibration sheets from state DMVs and AAMVA CDS specs

export function generateDD(
  stateCode: string,
  issueDate?: string,
  expirationDate?: string,
  licenseNumber?: string,
  option1?: string,
  revisionId?: string,
  auditInfo?: string,
): string {
  if (["AK", "CA", "CT", "DE", "HI", "IL", "KY", "NJ"].includes(stateCode) && !isValidIssueDate(issueDate)) return "";
  if (stateCode === "YT" && !licenseNumber?.trim()) return "";
  if (stateCode === "WA" && isWashingtonAuditRevision(revisionId)) {
    if (!isValidIssueDate(issueDate) || !/^WDL[A-Z0-9]{8}B$/.test(licenseNumber || "") ||
        !isValidWashingtonAuditInfo(auditInfo || "", revisionId)) return "";
    const { month, day, shortYear } = parseDateParts(issueDate);
    if (auditInfo?.slice(1, 7) !== `${month}${day}${shortYear}`) return "";
  }

  const { month, day, year, shortYear } = parseDateParts(issueDate);

  switch (stateCode) {
    // Alberta: four digits, hyphen, five digits (e.g. 0571-54946)
    case "AB":
      return `0${randomDigits(3)}-${randomDigits(5)}`;
    case "MB":
      return randomDigits(9);
    case "ON":
      return `G${randomLetter()}${randomDigits(7)}`;
    case "QC":
      return `PE${randomLetters(2)}${randomDigits(2)}${randomLetters(2)}${randomLetter()}`;
    case "SK":
      return randomDigits(10);
    case "YT": {
      const cleanLicenseNumber = licenseNumber?.replace(/\D/g, "") || "";
      return cleanLicenseNumber ? `${cleanLicenseNumber}R0` : "";
    }
    // Alabama: 2 letters + 8 digits
    case "AL":
      return `${randomLetters(2)}${randomDigits(8)}`;

    // Alaska: 7 digits, space, 3 digits, issue date (YYMMDD), 3 letters, and -0 or -1
    case "AK":
      return `${randomDigits(7)} ${randomDigits(3)}${shortYear}${month}${day}${randomLetters(3)}-${randomNum(0, 1)}`;

    // Arizona: 2 letters + 9 digits (e.g., YB123456789)
    case "AZ":
      return `${randomLetters(2)}${randomDigits(9)}`;

    // Arkansas: 9 or 10 digits, a space, then 4 digits
    case "AR":
      return `${randomDigits(randomNum(9, 10))} ${randomDigits(4)}`;

    // California: MM/DD/YYYYnnnnn/AAFD/YY
    case "CA":
      return `${month}/${day}/${year}${randomDigits(5)}/AAFD/${
        expirationDate && expirationDate.length === 8
          ? expirationDate.substring(6, 8)
          : shortYear
      }`;

    // Colorado: seven random digits
    case "CO":
      return randomDigits(7);

    // Connecticut: YYMMDD + six digits + fixed 01MV + random letter and digit
    case "CT":
      return `${shortYear}${month}${day}${randomDigits(6)}01MV${randomLetter()}${randomDigits(1)}`;

    // Delaware: L + YYYYMMDD + six digits + one letter
    case "DE":
      return `L${year}${month}${day}${randomDigits(6)}${randomLetter()}`;

    // DC: 10 digits
    case "DC":
      return randomDigits(10);

    // Florida: random letter + two digits + issue date (YYMMDD) + four digits
    case "FL":
      if (!isValidIssueDate(issueDate)) return "";
      return `${randomLetter()}${randomDigits(2)}${shortYear}${month}${day}${randomDigits(4)}`;

    // Georgia 2019: 11 digits + fixed 00 + five digits
    case "GA":
      return revisionId === "GA_2019"
        ? `${randomDigits(11)}00${randomDigits(5)}`
        : `${randomLetters(2)}${randomDigits(9)}`;

    // Hawaii: YYYYMMDD + twelve digits + hyphen + four letters
    case "HI":
      return `${year}${month}${day}${randomDigits(12)}-${randomLetters(4)}`;

    // Idaho: 2 letters + 9 digits
    case "ID":
      return `${randomLetters(2)}${randomDigits(9)}`;

    // Illinois: YYYYMMDD + three digits + two letters + four digits
    case "IL":
      return `${year}${month}${day}${randomDigits(3)}${randomLetters(2)}${randomDigits(4)}`;

    // Indiana: 10 digits
    case "IN":
      return randomDigits(10);

    // Iowa: 9 alphanumeric
    case "IA":
      return `${randomDigits(3)}${randomLetters(2)}${randomDigits(4)}`;

    // Kansas: 10 digits
    case "KS":
      return randomDigits(10);

    // Kentucky: issue date (YYYYMMDD) + eight random digits + fixed suffix
    case "KY":
      return `${year}${month}${day}${randomDigits(8)} 01111`;

    // Louisiana: 8 digits starting with 0
    case "LA":
      return `0${randomDigits(7)}`;

    // Maine: 10 digits
    case "ME":
      return randomDigits(10);

    // Maryland 2021: nine digits
    case "MD":
      return revisionId === "MD_2021"
        ? randomDigits(9)
        : `${randomLetters(2)}${randomDigits(12)}`;

    // Massachusetts: 2 letters + 9 digits
    case "MA":
      return `${randomLetters(2)}${randomDigits(9)}`;

    // Michigan: 13 digits
    case "MI":
      return randomDigits(13);

    // Minnesota: 12 digits
    case "MN":
      return randomDigits(12);

    // Mississippi: 9 digits
    case "MS":
      return randomDigits(9);

    // Missouri: issue year + 14 + four digits + 00 + two digits
    case "MO":
      if (!isValidIssueDate(issueDate)) return "";
      return `${shortYear}14${randomDigits(4)}00${randomDigits(2)}`;

    // Montana: 13 digits
    case "MT":
      return randomDigits(13);

    // Nebraska: 25 alphanumeric (per NE DMV calibration: 1234567890123456789012345)
    case "NE":
      return randomDigits(25);

    // Nevada: 10 digits
    case "NV":
      return randomDigits(10);

    // New Hampshire: two random letters + four digits + letter + two digits + letter + two digits + letter
    case "NH":
      return `${randomLetters(2)}${randomDigits(4)}${randomLetter()}${randomDigits(2)}${randomLetter()}${randomDigits(2)}${randomLetter()}`;

    // New Jersey: option 1 + issue year + day of year + fixed 0000 + four digits
    case "NJ": {
      if (!issueDate || !isValidIssueDate(issueDate)) return "";
      const issueMonth = Number(issueDate.substring(0, 2));
      const issueDay = Number(issueDate.substring(2, 4));
      const issueYear = Number(issueDate.substring(4, 8));
      const issueTimestamp = Date.UTC(issueYear, issueMonth - 1, issueDay);
      const dayOfYear = padZero(Math.floor((issueTimestamp - Date.UTC(issueYear, 0, 0)) / 86400000), 3);
      return `${(option1?.trim() || "WV").toUpperCase()}${issueYear}${dayOfYear}0000${randomDigits(4)}`;
    }

    // New Mexico: 9 digits
    case "NM":
      return randomDigits(9);

    // New York: 10 digits (no spaces in barcode data)
    case "NY":
      return randomDigits(10);

    // North Carolina: 001 followed by seven random digits
    case "NC":
      return `001${randomDigits(7)}`;

    // North Dakota: 3 letters + 6 digits
    case "ND":
      return `${randomLetters(3)}${randomDigits(6)}`;

    // Ohio: 9 digits
    case "OH":
      return randomDigits(9);

    // Oklahoma: 10 digits
    case "OK":
      return randomDigits(10);

    // Oregon: 7 digits
    case "OR":
      return randomDigits(7);

    // Pennsylvania: 2 letters + 10 digits
    case "PA":
      return `${randomLetters(2)}${randomDigits(10)}`;

    // Rhode Island: 7 digits
    case "RI":
      return randomDigits(7);

    // South Carolina: 10 digits
    case "SC":
      return randomDigits(10);

    // South Dakota: 10 digits
    case "SD":
      return randomDigits(10);

    // Tennessee: 9 digits
    case "TN":
      return randomDigits(9);

    // Texas: 20 digits (e.g., 00629380085007284213)
    case "TX":
      return randomDigits(20);

    // Utah: 10 digits
    case "UT":
      return randomDigits(10);

    // Vermont: 8 digits
    case "VT":
      return randomDigits(8);

    // Virginia: 9 digits (e.g., 071536360)
    case "VA":
      return randomDigits(9);

    // Washington: document number followed by audit information
    case "WA":
      return isWashingtonAuditRevision(revisionId)
        ? `${licenseNumber}${auditInfo}`
        : `${randomLetters(5)}${randomDigits(7)}`;

    // West Virginia: 7 alphanumeric
    case "WV":
      return `${randomLetter()}${randomDigits(6)}`;

    // Wisconsin: letter + 15 digits (Lnnn-nnnn-nnnn-nn)
    case "WI":
      return `${randomLetter()}${randomDigits(3)}-${randomDigits(4)}-${randomDigits(4)}-${randomDigits(2)}`;

    // Wyoming: 9 digits
    case "WY":
      return `${randomDigits(6)}-${randomDigits(3)}`;

    // Default: 10 digits
    default:
      return randomDigits(10);
  }
}

// ===================== INVENTORY CONTROL NUMBER (ICN / DCK) =====================
// DCK is typically the 1D barcode value on the card
// Based on real barcode calibration sheets from state DMVs

export function generateICN(
  stateCode: string,
  dlNumber?: string,
  issueDate?: string,
  lastName?: string,
  revisionId?: string,
  dateOfBirth?: string,
  dateFormat: "MMDDYYYY" | "YYYYMMDD" = "MMDDYYYY",
): string {
  if (["AL", "CA", "HI"].includes(stateCode) && !isValidIssueDate(issueDate)) return "";
  if (stateCode === "MO" && !isValidIssueDate(issueDate)) return "";

  const { month, day, year, shortYear, dayOfYear } = parseDateParts(issueDate);

  // Strip non-alphanumeric from DL number for embedding
  const cleanDL = (dlNumber || "").replace(/[^A-Z0-9]/gi, "");
  if (["AL", "CA", "CT", "IL", "NE"].includes(stateCode) && !cleanDL) return "";
  if (stateCode === "MO" && !/^[A-Z]\d{9}$/i.test(dlNumber || "")) return "";
  if (stateCode === "IL" && !/^[A-Z0-9]{12}$/i.test(cleanDL)) return "";

  switch (stateCode) {
    // Alabama: document number + random digits + issue year + day of year + fixed 01 suffix
    case "AL":
      return `${cleanDL}${randomDigits(5)}${shortYear}${dayOfYear}01`;

    // Louisiana: fixed 00700 prefix followed by 11 random digits
    case "LA":
      return `00700${randomDigits(11)}`;

    // Manitoba: nine numeric characters
    case "MB":
      return randomDigits(9);

    // Ontario: seven numeric characters
    case "ON":
      return randomDigits(7);

    // Quebec: seven numeric characters
    case "QC":
      return randomDigits(7);

    // Saskatchewan: one letter followed by eight numeric characters
    case "SK":
      return `${randomLetter()}${randomDigits(8)}`;

    // Alaska: fixed 1000 prefix followed by six random digits
    case "AK":
      return `1000${randomDigits(6)}`;

    // Arizona: 14 alphanumeric
    case "AZ":
      return `${randomLetters(2)}${randomDigits(12)}`;

    // Arkansas: fixed 02101 prefix followed by 11 random digits
    case "AR":
      return `02101${randomDigits(11)}`;

    // California: issue year + day of year + DL number + fixed 0401 suffix
    // Example: 21237D12345670401
    case "CA":
      return `${shortYear}${dayOfYear}${cleanDL.padEnd(8, "0").substring(0, 8)}0401`;

    // Colorado: 20 digits
    case "CO":
      return randomDigits(20);

    // Connecticut: DL number + CT + fixed special code
    case "CT":
      return `${cleanDL}CT3ENV01`;

    // Delaware: fixed 0110 prefix followed by twelve digits
    case "DE":
      return `0110${randomDigits(12)}`;

    // DC: 18 digits
    case "DC":
      return randomDigits(18);

    // Florida: fixed 0100 prefix followed by 12 random digits
    case "FL":
      return `0100${randomDigits(12)}`;

    // Georgia 2019: fixed 1000 prefix followed by seven digits
    case "GA":
      return revisionId === "GA_2019" ? `1000${randomDigits(7)}` : randomDigits(18);

    // Hawaii: issue date plus six days, fixed segment, and three digits
    case "HI": {
      const dateAfterSixDays = new Date(0);
      dateAfterSixDays.setUTCFullYear(Number(year), Number(month) - 1, Number(day) + 6);
      const dateCode = `${dateAfterSixDays.getUTCFullYear()}${padZero(dateAfterSixDays.getUTCMonth() + 1)}${padZero(dateAfterSixDays.getUTCDate())}`;
      return `${dateCode}_053001_2_${randomDigits(3)}`;
    }

    // Idaho: 15 alphanumeric
    case "ID":
      return `${randomLetters(2)}${randomDigits(13)}`;

    // Illinois: 20 alphanumeric
    case "IL":
      return `${cleanDL}${randomAlphanumeric(6)}01`;

    // Indiana: 18 digits
    case "IN":
      return randomDigits(18);

    // Iowa: 18 alphanumeric
    case "IA":
      return `${randomDigits(3)}${randomLetters(2)}${randomDigits(13)}`;

    // Kansas: 18 digits
    case "KS":
      return randomDigits(18);

    // Kentucky: fixed 04601 prefix + 11 random digits
    case "KY":
      return `04601${randomDigits(11)}`;

    // Maine: 18 digits
    case "ME":
      return randomDigits(18);

    // Maryland 2021: fixed 101 prefix + seven digits
    case "MD":
      return revisionId === "MD_2021"
        ? `101${randomDigits(7)}`
        : `${randomLetters(2)}${randomDigits(16)}`;

    // Massachusetts: 18 alphanumeric
    case "MA":
      return `${randomLetters(2)}${randomDigits(16)}`;

    // Michigan: document number + birth date (YYYYMMDD) + issue date (YYYYMMDD)
    case "MI": {
      if (!cleanDL) return "";
      const birthDate = normalizeDateToYYYYMMDD(dateOfBirth, dateFormat);
      const issueDateYYYYMMDD = normalizeDateToYYYYMMDD(issueDate, dateFormat);
      return birthDate && issueDateYYYYMMDD ? `${cleanDL}${birthDate}${issueDateYYYYMMDD}` : "";
    }

    // Minnesota: 18 digits
    case "MN":
      return randomDigits(18);

    // Mississippi: 18 digits
    case "MS":
      return randomDigits(18);

    // Missouri: issue year + following day-of-year + DL number + fixed 0101 suffix
    case "MO":
      return `${shortYear}${padZero(Number(dayOfYear) + 1, 3)}${cleanDL.toUpperCase()}0101`;

    // Montana: 18 digits
    case "MT":
      return randomDigits(18);

    // Nebraska: Letter + DL# + state code + suffix (per NE calibration: A12345678NEW6XM01)
    case "NE":
      return `${randomLetter()}${cleanDL.padEnd(8, "0").substring(0, 8)}${stateCode}${randomDigits(1)}${randomLetters(2)}${randomDigits(2)}`;

    // Nevada: 18 digits
    case "NV":
      return randomDigits(18);

    // New Hampshire: fixed 0 followed by 7 random digits
    case "NH":
      return generateNewHampshireIdentifier();

    // New Jersey: first letter of last name + 13 alphanumeric characters + fixed 8M01
    case "NJ": {
      const initial = lastName?.trim().charAt(0).toUpperCase();
      if (!initial) return "";
      const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
      const randomPart = Array.from({ length: 13 }, () => characters[randomNum(0, characters.length - 1)]).join("");
      return `${initial}${randomPart}8M01`;
    }

    // New Mexico: 18 digits
    case "NM":
      return randomDigits(18);

    // New York: 14 digits (no spaces)
    case "NY":
      return randomDigits(14);

    // North Carolina: document number + NC + four alphanumeric characters + 01
    case "NC":
      return /^00000\d{7}$/.test(dlNumber || "")
        ? `${dlNumber}NC${randomAlphanumeric(4)}01`
        : "";

    // North Dakota: 18 alphanumeric
    case "ND":
      return `${randomLetters(3)}${randomDigits(15)}`;

    // Ohio: one letter followed by eight digits
    case "OH":
      return `${randomLetter()}${randomDigits(8)}`;

    // Oklahoma: 18 digits
    case "OK":
      return randomDigits(18);

    // Oregon: 18 digits
    case "OR":
      return randomDigits(18);

    // Pennsylvania: 18 digits
    case "PA":
      return randomDigits(18);

    // Rhode Island: 18 digits
    case "RI":
      return randomDigits(18);

    // South Carolina: 18 digits
    case "SC":
      return randomDigits(18);

    // South Dakota: 18 digits
    case "SD":
      return randomDigits(18);

    // Tennessee: 18 digits
    case "TN":
      return randomDigits(18);

    // Texas: fixed 10000 prefix followed by six random digits
    case "TX":
      return `10000${randomDigits(6)}`;

    // Utah: 18 digits
    case "UT":
      return randomDigits(18);

    // Vermont: 18 digits
    case "VT":
      return randomDigits(18);

    // Virginia: 16 digits (e.g., 9061900001136215)
    case "VA":
      return randomDigits(16);

    // Washington: 18 alphanumeric
    case "WA":
      return `${randomLetters(5)}${randomDigits(13)}`;

    // West Virginia: 18 alphanumeric
    case "WV":
      return `${randomLetter()}${randomDigits(17)}`;

    // Wisconsin: Letter + 15 digits
    case "WI":
      return `${randomLetter()}${randomDigits(3)}-${randomDigits(4)}-${randomDigits(4)}-${randomDigits(4)}`;

    // Wyoming: 18 digits
    case "WY":
      return `${randomDigits(9)}-${randomDigits(9)}`;

    // Default: YY + DOY + Letter + 11 digits
    default:
      return `${shortYear}${dayOfYear}${randomLetter()}${randomDigits(11)}`;
  }
}
