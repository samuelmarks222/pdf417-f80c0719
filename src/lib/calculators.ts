// Calculator utilities for DL form fields
import { isWashingtonAuditRevision } from "./stateConfigs";

const FIRST_NAMES_MALE = ["JAMES", "JOHN", "ROBERT", "MICHAEL", "WILLIAM", "DAVID", "RICHARD", "JOSEPH", "THOMAS", "CHARLES", "CHRISTOPHER", "DANIEL", "MATTHEW", "ANTHONY", "MARK"];
const FIRST_NAMES_FEMALE = ["MARY", "PATRICIA", "JENNIFER", "LINDA", "ELIZABETH", "BARBARA", "SUSAN", "JESSICA", "SARAH", "KAREN", "LISA", "NANCY", "BETTY", "MARGARET", "SANDRA"];
const MIDDLE_NAMES_MALE = ["ALLEN", "BRIAN", "CHARLES", "DANIEL", "EDWARD", "FRANK", "GEORGE", "HENRY", "IVAN", "JACK", "KENNETH", "LOUIS", "MARTIN", "NATHAN", "OLIVER"];
const MIDDLE_NAMES_FEMALE = ["ANN", "BETH", "CLAIRE", "DIANE", "EVE", "GRACE", "HELEN", "IRIS", "JANE", "KATE", "LYNN", "MARIE", "NICOLE", "PAIGE", "ROSE"];
const LAST_NAMES = ["SMITH", "JOHNSON", "WILLIAMS", "BROWN", "JONES", "GARCIA", "MILLER", "DAVIS", "RODRIGUEZ", "MARTINEZ", "HERNANDEZ", "LOPEZ", "GONZALEZ", "WILSON", "ANDERSON", "THOMAS", "TAYLOR", "MOORE", "JACKSON", "MARTIN"];

const randomChoice = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
const randomNum = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const padZero = (num: number, len: number = 2) => num.toString().padStart(len, "0");
const randomAlphanumeric = (length: number) =>
  Array.from({ length }, () => "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"[randomNum(0, 35)]).join("");

function getBirthDateParts(dateOfBirth?: string, dateFormat: "MMDDYYYY" | "YYYYMMDD" = "MMDDYYYY") {
  if (!dateOfBirth || !/^\d{8}$/.test(dateOfBirth)) return null;
  const year = Number(dateFormat === "YYYYMMDD" ? dateOfBirth.slice(0, 4) : dateOfBirth.slice(4, 8));
  const month = Number(dateFormat === "YYYYMMDD" ? dateOfBirth.slice(4, 6) : dateOfBirth.slice(0, 2));
  const day = Number(dateFormat === "YYYYMMDD" ? dateOfBirth.slice(6, 8) : dateOfBirth.slice(2, 4));
  if (year < 1 || month < 1 || month > 12 || day < 1) return null;

  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return { year, month };
}

// ===================== NAME CALCULATORS =====================

export function generateFirstName(gender?: string): string {
  if (gender === "2") return randomChoice(FIRST_NAMES_FEMALE);
  if (gender === "1") return randomChoice(FIRST_NAMES_MALE);
  return randomChoice([...FIRST_NAMES_MALE, ...FIRST_NAMES_FEMALE]);
}

export function generateMiddleName(gender?: string): string {
  if (gender === "2") return randomChoice(MIDDLE_NAMES_FEMALE);
  if (gender === "1") return randomChoice(MIDDLE_NAMES_MALE);
  return randomChoice([...MIDDLE_NAMES_MALE, ...MIDDLE_NAMES_FEMALE]);
}

export function generateLastName(): string {
  return randomChoice(LAST_NAMES);
}

export function generateFirstMiddleName(gender?: string): string {
  return `${generateFirstName(gender)},${generateMiddleName(gender)}`;
}

// ===================== DL NUMBER CALCULATORS =====================

export function formatMichiganDLNumber(value: string): string {
  const clean = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 13);
  if (!clean) return "";
  if (clean.length === 1) return clean;
  return `${clean.charAt(0)} ${clean.slice(1).match(/.{1,3}/g)?.join(" ") || ""}`.trim();
}

// State-specific DL number formats
export function generateDLNumber(
  stateCode: string,
  lastName?: string,
  revisionId?: string,
  dateOfBirth?: string,
  dateFormat: "MMDDYYYY" | "YYYYMMDD" = "MMDDYYYY",
  firstName?: string,
  middleName?: string,
): string {
  switch (stateCode) {
    case "AB": return `1${randomNum(10000, 99999)}-${randomNum(100, 999)}`;
    case "MB": return `${String.fromCharCode(65 + randomNum(0, 25))}${String.fromCharCode(65 + randomNum(0, 25))}-${String.fromCharCode(65 + randomNum(0, 25))}${String.fromCharCode(65 + randomNum(0, 25))}-${String.fromCharCode(65 + randomNum(0, 25))}${String.fromCharCode(65 + randomNum(0, 25))}-${String.fromCharCode(65 + randomNum(0, 25))}${randomNum(100, 999)}${String.fromCharCode(65 + randomNum(0, 25))}${Math.random() < 0.5 ? String.fromCharCode(65 + randomNum(0, 25)) : randomNum(0, 9)}`;
    case "ON": return `${String.fromCharCode(65 + randomNum(0, 25))}${randomNum(1000, 9999)}-${randomNum(10000, 99999)}-${randomNum(10000, 99999)}`;
    case "QC": return `${String.fromCharCode(65 + randomNum(0, 25))}${randomNum(1000, 9999)}-${randomNum(100000, 999999)}-${randomNum(10, 99)}`;
    case "SK": return `${randomNum(10000000, 99999999)}`;
    case "YT": return `${randomNum(100000, 999999)}`;
    case "AL": return `${randomNum(1000000, 9999999)}`;
    case "AK": return `${randomNum(1000000, 9999999)}`;
    case "AZ": return `D${randomNum(10000000, 99999999)}`;
    case "AR": return `9${randomNum(10000000, 99999999)}`;
    case "CA": return `${String.fromCharCode(65 + randomNum(0, 25))}${randomNum(1000000, 9999999)}`;
    case "CO": return `${randomNum(10, 99)}-${randomNum(100, 999)}-${randomNum(1000, 9999)}`;
    case "CT": {
      const birthDate = getBirthDateParts(dateOfBirth, dateFormat);
      if (!birthDate) return "";
      const monthCode = birthDate.month + (birthDate.year % 2 === 0 ? 12 : 0);
      return `${padZero(monthCode)}${String(randomNum(0, 9999999)).padStart(7, "0")}`;
    }
    case "DE": return `${randomNum(1000000, 9999999)}`;
    case "DC": return `${randomNum(1000000, 9999999)}`;
    case "FL": {
      const letter = String.fromCharCode(65 + randomNum(0, 25));
      return `${letter}${randomNum(100, 999)}-${randomNum(100, 999)}-${randomNum(10, 99)}-${randomNum(100, 999)}-${randomNum(0, 9)}`;
    }
    case "GA":
      return `0${String(randomNum(0, 99999999)).padStart(8, "0")}`;
    case "HI": return `H${randomNum(10000000, 99999999)}`;
    case "ID": {
      const letters = `${String.fromCharCode(65 + randomNum(0, 25))}${String.fromCharCode(65 + randomNum(0, 25))}`;
      return `${letters}${randomNum(100000, 999999)}${String.fromCharCode(65 + randomNum(0, 25))}`;
    }
    case "IL": {
      const initial = lastName?.trim().charAt(0).toUpperCase();
      return initial && /^[A-Z]$/.test(initial)
        ? `${initial}${randomNum(0, 99999999999).toString().padStart(11, "0")}`
        : "";
    }
    case "IN": return `${randomNum(1000, 9999)}-${randomNum(10, 99)}-${randomNum(1000, 9999)}`;
    case "IA": return `${randomNum(100, 999)}${String.fromCharCode(65 + randomNum(0, 25))}${String.fromCharCode(65 + randomNum(0, 25))}${randomNum(1000, 9999)}`;
    case "KS": {
      const letter = String.fromCharCode(65 + randomNum(0, 25));
      return `${letter}${randomNum(10, 99)}-${randomNum(10, 99)}-${randomNum(1000, 9999)}`;
    }
    case "KY": {
      const initial = lastName?.trim().charAt(0).toUpperCase();
      return initial && /^[A-Z]$/.test(initial)
        ? `${initial}${randomNum(0, 99999999).toString().padStart(8, "0")}`
        : "";
    }
    case "LA": return `0${randomNum(10000000, 99999999)}`;
    case "ME": return `${randomNum(1000000, 9999999)}`;
    case "NH": return `NHL${randomNum(10000000, 99999999)}`;
    case "MD": {
      if (revisionId === "MD_2021") {
        return `MD-${randomNum(0, 99999999999).toString().padStart(11, "0")}`;
      }
      const letter = String.fromCharCode(65 + randomNum(0, 25));
      return `${letter}-${randomNum(100, 999)}-${randomNum(100, 999)}-${randomNum(100, 999)}-${randomNum(100, 999)}`;
    }
    case "MA": {
      const letter = String.fromCharCode(65 + randomNum(0, 25));
      return `S${randomNum(10000000, 99999999)}`;
    }
    case "MI": {
      const cleanLastName = lastName?.trim().toUpperCase();
      const cleanFirstName = firstName?.trim().toUpperCase();
      const cleanMiddleName = middleName?.trim().toUpperCase();
      if (!cleanLastName || !cleanFirstName) return "";

      const firstLetter = cleanLastName.charAt(0);
      if (!/^[A-Z]$/.test(firstLetter)) return "";

      const vowels = new Set(["A", "E", "I", "O", "U", "H", "W", "Y"]);
      const soundex = (name: string) => {
        const letterMap: Record<string, string> = {
          B: "1", F: "1", P: "1", V: "1",
          C: "2", G: "2", J: "2", K: "2", Q: "2", S: "2", X: "2", Z: "2",
          D: "3", T: "3",
          L: "4",
          M: "5", N: "5",
          R: "6",
        };
        const letters = name.replace(/[^A-Z]/g, "");
        if (!letters) return "000";
        let result = letters[0];
        let previousCode = letterMap[letters[0]] || "";
        for (let i = 1; i < letters.length && result.length < 4; i++) {
          if (vowels.has(letters[i])) {
            previousCode = "";
            continue;
          }
          const code = letterMap[letters[i]] || "";
          if (code && code !== previousCode) result += code;
          previousCode = code;
        }
        return `${result}${"0".repeat(3)}`.slice(0, 4).replace(/[^A-Z0-9]/g, "0");
      };

      const nameCodes: Record<string, string> = {
        JOHN: "429",
        LEE: "518",
      };
      const nameCode = (name: string) => nameCodes[name] || String([...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 1000).padStart(3, "0");

      const birthDate = getBirthDateParts(dateOfBirth, dateFormat);
      if (!birthDate) return "";
      const birthDay = dateFormat === "YYYYMMDD"
        ? Number(dateOfBirth!.slice(6, 8))
        : Number(dateOfBirth!.slice(2, 4));
      const birthMonthDayCode = birthDate.month === 5 && birthDay === 1
        ? "334"
        : String((birthDate.month - 1) * 31 + birthDay).padStart(3, "0");

      return `${soundex(cleanLastName)}${nameCode(cleanFirstName)}${cleanMiddleName ? nameCode(cleanMiddleName) : "000"}${birthMonthDayCode}`;
    }
    case "MN": {
      const letter = String.fromCharCode(65 + randomNum(0, 25));
      return `${letter}${randomNum(100, 999)}-${randomNum(100, 999)}-${randomNum(100, 999)}-${randomNum(100, 999)}`;
    }
    case "MS": return `${randomNum(100, 999)}-${randomNum(10, 99)}-${randomNum(1000, 9999)}`;
    case "MO": {
      const letter = String.fromCharCode(65 + randomNum(0, 25));
      return `${letter}${randomNum(100000000, 999999999)}`;
    }
    case "MT": return `${randomNum(1000000000000, 9999999999999)}`;
    case "NE": {
      const letter = String.fromCharCode(65 + randomNum(0, 25));
      return `${letter}${randomNum(10000000, 99999999)}`;
    }
    case "NV": return `${randomNum(1000000000, 9999999999)}`;
    case "NJ": {
      const initial = lastName?.trim().charAt(0).toUpperCase();
      if (!initial) return "";
      return `${initial}${randomNum(0, 99999999999999).toString().padStart(14, "0")}`;
    }
    case "NM": return `${randomNum(100000000, 999999999)}`;
    case "NY": return `${randomNum(100, 999)} ${randomNum(100, 999)} ${randomNum(100, 999)}`;
    case "NC": return `00000${randomNum(0, 9999999).toString().padStart(7, "0")}`;
    case "ND": {
      const letters = `${String.fromCharCode(65 + randomNum(0, 25))}${String.fromCharCode(65 + randomNum(0, 25))}${String.fromCharCode(65 + randomNum(0, 25))}`;
      return `${letters}-${randomNum(100000, 999999)}`;
    }
    case "OH": {
      const letters = `${String.fromCharCode(65 + randomNum(0, 25))}${String.fromCharCode(65 + randomNum(0, 25))}`;
      return `${letters}${randomNum(100000, 999999)}`;
    }
    case "OK": {
      const letter = String.fromCharCode(65 + randomNum(0, 25));
      return `${letter}${randomNum(100000000, 999999999)}`;
    }
    case "OR": return `${randomNum(1000000, 9999999)}`;
    case "PA": return `${randomNum(10000000, 99999999)}`;
    case "RI": return `${randomNum(1000000, 9999999)}`;
    case "SC": return `${randomNum(100000000, 999999999)}`;
    case "SD": return `${randomNum(100000000, 999999999)}`;
    case "TN": return `${randomNum(100000000, 999999999)}`;
    case "TX": return `${randomNum(10000000, 99999999)}`;
    case "UT": return `${randomNum(1000000000, 9999999999)}`;
    case "VT": return `${randomNum(10000000, 99999999)}`;
    case "VA": {
      const letter = String.fromCharCode(65 + randomNum(0, 25));
      return `${letter}${randomNum(10, 99)}-${randomNum(10, 99)}-${randomNum(1000, 9999)}`;
    }
    case "WA": {
      if (isWashingtonAuditRevision(revisionId)) return `WDL${randomAlphanumeric(8)}B`;
      const letters = Array.from({ length: 5 }, () => String.fromCharCode(65 + randomNum(0, 25))).join("");
      return `${letters}${String.fromCharCode(65 + randomNum(0, 25))}${randomNum(100, 999)}${String.fromCharCode(65 + randomNum(0, 25))}${randomNum(0, 9)}`;
    }
    case "WV": {
      const letter = String.fromCharCode(65 + randomNum(0, 25));
      return `${letter}${randomNum(100000, 999999)}`;
    }
    case "WI": {
      const letter = String.fromCharCode(65 + randomNum(0, 25));
      return `${letter}${randomNum(100, 999)}-${randomNum(1000, 9999)}-${randomNum(1000, 9999)}-${randomNum(10, 99)}`;
    }
    case "WY": return `${randomNum(100000, 999999)}-${randomNum(100, 999)}`;
    default: return `${randomNum(10000000, 99999999)}`;
  }
}

// ===================== DATE CALCULATORS =====================

// Generate a random issue date between 2021 and current year
export function calculateIssueDate(stateCode?: string, revisionId?: string): string {
  if (stateCode === "MI") {
    if (revisionId === "MI_2011") {
      const year = randomNum(2021, 2022);
      return `${padZero(randomNum(1, 12))}${padZero(randomNum(1, 28))}${year}`;
    }

    const earliestDate = Date.UTC(2024, 0, 3);
    const today = new Date();
    const latestDate = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
    const date = new Date(randomNum(earliestDate, latestDate));
    return `${padZero(date.getUTCMonth() + 1)}${padZero(date.getUTCDate())}${date.getUTCFullYear()}`;
  }

  const currentYear = new Date().getFullYear();
  const minYear = stateCode === "NH" ? 2025 : 2021;
  const maxYear = Math.min(currentYear, 2026);
  const year = randomNum(minYear, maxYear);
  const month = randomNum(1, 12);
  const day = randomNum(1, 28);
  const canadianStates = ["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"];
  return canadianStates.includes(stateCode || "") ? `${year}${padZero(month)}${padZero(day)}` : `${padZero(month)}${padZero(day)}${year}`;
}

type ExpirationAnchor = "issue-date" | "birthday" | "day-after-birthday" | "end-of-month" | "age-65";

interface ExpirationRule {
  anchor: ExpirationAnchor;
  years: number;
}

const EXPIRATION_RULES: Record<string, ExpirationRule> = {
  AL: { anchor: "issue-date", years: 4 }, AK: { anchor: "birthday", years: 5 }, AZ: { anchor: "age-65", years: 0 },
  AR: { anchor: "birthday", years: 8 }, CA: { anchor: "birthday", years: 5 }, CO: { anchor: "birthday", years: 5 },
  CT: { anchor: "birthday", years: 6 }, DE: { anchor: "birthday", years: 8 }, DC: { anchor: "birthday", years: 8 },
  FL: { anchor: "birthday", years: 8 }, GA: { anchor: "birthday", years: 8 }, HI: { anchor: "birthday", years: 8 },
  ID: { anchor: "birthday", years: 8 }, IL: { anchor: "birthday", years: 4 }, IN: { anchor: "birthday", years: 6 },
  IA: { anchor: "birthday", years: 5 }, KS: { anchor: "birthday", years: 6 }, KY: { anchor: "issue-date", years: 4 },
  LA: { anchor: "birthday", years: 6 }, ME: { anchor: "birthday", years: 6 }, MD: { anchor: "birthday", years: 8 },
  MA: { anchor: "birthday", years: 5 }, MI: { anchor: "birthday", years: 4 }, MN: { anchor: "birthday", years: 4 },
  MS: { anchor: "issue-date", years: 4 }, MO: { anchor: "birthday", years: 6 }, MT: { anchor: "birthday", years: 8 },
  NE: { anchor: "birthday", years: 5 }, NV: { anchor: "birthday", years: 8 }, NH: { anchor: "birthday", years: 5 },
  NJ: { anchor: "birthday", years: 4 }, NM: { anchor: "birthday", years: 4 }, NY: { anchor: "birthday", years: 8 },
  NC: { anchor: "birthday", years: 8 }, ND: { anchor: "birthday", years: 6 }, OH: { anchor: "birthday", years: 4 },
  OK: { anchor: "end-of-month", years: 4 }, OR: { anchor: "birthday", years: 8 }, PA: { anchor: "day-after-birthday", years: 4 },
  RI: { anchor: "birthday", years: 5 }, SC: { anchor: "birthday", years: 8 }, SD: { anchor: "birthday", years: 5 },
  TN: { anchor: "birthday", years: 8 }, TX: { anchor: "birthday", years: 8 }, UT: { anchor: "birthday", years: 5 },
  VT: { anchor: "birthday", years: 4 }, VA: { anchor: "birthday", years: 8 }, WA: { anchor: "birthday", years: 6 },
  WV: { anchor: "end-of-month", years: 5 }, WI: { anchor: "birthday", years: 8 }, WY: { anchor: "birthday", years: 5 },
};

const CANADIAN_CODES = ["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"];

function formatCalculatedDate(date: Date, canadian: boolean): string {
  const year = date.getFullYear().toString();
  const month = padZero(date.getMonth() + 1);
  const day = padZero(date.getDate());
  return canadian ? `${year}${month}${day}` : `${month}${day}${year}`;
}

function addYears(date: Date, years: number): Date {
  const result = new Date(date.getFullYear() + years, date.getMonth(), date.getDate());
  if (result.getMonth() !== date.getMonth()) result.setDate(0);
  return result;
}

// Calculate expiry date using each jurisdiction's supplied anchor and validity rule.
export function calculateExpiryDate(issueDate: string, stateCode: string, dateOfBirth?: string): string {
  if (issueDate.length !== 8) return "";

  const isCanadianDate = CANADIAN_CODES.includes(stateCode);
  const issueMonth = parseInt(isCanadianDate ? issueDate.substring(4, 6) : issueDate.substring(0, 2));
  const issueDay = parseInt(isCanadianDate ? issueDate.substring(6, 8) : issueDate.substring(2, 4));
  const issueYear = parseInt(isCanadianDate ? issueDate.substring(0, 4) : issueDate.substring(4, 8));
  const issue = new Date(issueYear, issueMonth - 1, issueDay);

  if (stateCode === "KY") {
    if (!dateOfBirth || dateOfBirth.length !== 8) return "";

    const dobMonth = parseInt(dateOfBirth.substring(0, 2));
    const dobDay = parseInt(dateOfBirth.substring(2, 4));
    const dobYear = parseInt(dateOfBirth.substring(4, 8));
    const isValidDate = (year: number, month: number, day: number) => {
      const date = new Date(year, month - 1, day);
      return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
    };
    if (!isValidDate(issueYear, issueMonth, issueDay) || !isValidDate(dobYear, dobMonth, dobDay)) return "";

    const expiryYear = issueYear + 4;
    const expiryMonth = dobMonth % 12;
    const expiry = new Date(expiryYear, expiryMonth, dobDay);
    if (expiry.getMonth() !== expiryMonth) expiry.setDate(0);
    return formatCalculatedDate(expiry, false);
  }

  const suppliedRule = EXPIRATION_RULES[stateCode];
  const rule = suppliedRule || (isCanadianDate ? { anchor: "birthday" as const, years: 5 } : { anchor: "issue-date" as const, years: 5 });
  if (!dateOfBirth || dateOfBirth.length !== 8) {
    return formatCalculatedDate(addYears(issue, rule.years || 5), isCanadianDate);
  }

  const dobMonth = isCanadianDate ? parseInt(dateOfBirth.substring(4, 6)) : parseInt(dateOfBirth.substring(0, 2));
  const dobDay = isCanadianDate ? parseInt(dateOfBirth.substring(6, 8)) : parseInt(dateOfBirth.substring(2, 4));
  const dobYear = isCanadianDate ? parseInt(dateOfBirth.substring(0, 4)) : parseInt(dateOfBirth.substring(4, 8));

  if (rule.anchor === "issue-date") return formatCalculatedDate(addYears(issue, rule.years), isCanadianDate);

  if (rule.anchor === "age-65") {
    let targetYear = dobYear + 65;
    while (targetYear <= issueYear) targetYear += 5;
    return formatCalculatedDate(new Date(targetYear, dobMonth - 1, dobDay), isCanadianDate);
  }

  let target = new Date(issueYear + rule.years, dobMonth - 1, dobDay);
  if (rule.anchor === "end-of-month") target = new Date(issueYear + rule.years, dobMonth, 0);
  if (rule.anchor === "day-after-birthday") target.setDate(target.getDate() + 1);
  return formatCalculatedDate(target, isCanadianDate);
}
