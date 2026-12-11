import { AAMVA_CONTROL, AAMVA_REAL_ID_COMPLIANCE, FALLBACKS } from "./constants";
import {
  ensureDateMMDDYYYY,
  formatHeightInches,
  formatWeight,
  normalizeAlphanumeric,
  normalizePostalCode,
  normalizeStateCode,
  padZero,
  sanitizeAamvaCode,
  sanitizeUpper,
} from "./formatters";
import { getStateConfig } from "../stateConfigs";

export interface AamvaEncodeInput {
  stateCode: string;
  revisionId?: string;
  firstName: string;
  middleName: string;
  lastName: string;
  firstMiddleName: string;
  nameSuffix: string;
  streetAddress: string;
  addressLine2?: string;
  city: string;
  postalCode: string;
  dateOfBirth: string;
  gender: string;
  eyeColor: string;
  hairColor: string;
  hairColorOnDL?: string;
  height: string;
  weight: string;
  race: string;
  licenseNumber: string;
  dlClass: string;
  issueDate: string;
  expirationDate: string;
  documentDiscriminator: string;
  inventoryControlNumber: string;
  option2?: string;
  option3?: string;
  restrictions: string;
  endorsement: string;
  donor: string;
  complianceType?: string;
  revisionDate?: string;
}

interface BuildDlSubfileArgs {
  data: AamvaEncodeInput;
  fullStateName: string;
}

export function buildDlSubfile({ data, fullStateName }: BuildDlSubfileArgs): string {
  const stateCode = normalizeStateCode(data.stateCode);
  const stateConfig = getStateConfig(stateCode);
  const revision = stateConfig?.revisions.find((item) => item.id === data.revisionId) ?? stateConfig?.revisions[0];
  const fields = revision?.fields;
  const [combinedFirstNameRaw = "", combinedMiddleNameRaw = ""] = sanitizeUpper(data.firstMiddleName || "", 81)
    .split(",")
    .map((part) => part.trim());

  const sourceLastName = sanitizeUpper(data.lastName || "", 128);
  const usesCombinedName = fields?.hasFirstMiddleCombined ?? false;
  const sourceFirstName = sanitizeUpper(
    (usesCombinedName ? combinedFirstNameRaw || data.firstName : data.firstName) || "",
    128,
  );
  const sourceMiddleName = sanitizeUpper(
    (usesCombinedName ? combinedMiddleNameRaw || data.middleName : data.middleName) || "",
    128,
  );

  const lastName = sourceLastName.substring(0, 40);
  const firstName = sourceFirstName.substring(0, 40);
  const supportsMiddleName = fields ? fields.hasMiddleName || fields.hasFirstMiddleCombined : true;
  const middleName = supportsMiddleName ? sourceMiddleName.substring(0, 40) : "";

  const issueDate = ensureDateMMDDYYYY(data.issueDate, FALLBACKS.ISSUE);
  const dob = ensureDateMMDDYYYY(data.dateOfBirth, FALLBACKS.DOB);
  const expiryDate = ensureDateMMDDYYYY(data.expirationDate, FALLBACKS.EXPIRY);
  const revisionDate = ensureDateMMDDYYYY(data.revisionDate || "", FALLBACKS.REVISION);

  const licenseNumber = sanitizeUpper(data.licenseNumber || FALLBACKS.LICENSE_NUMBER, 25);
  const documentDiscriminator = data.documentDiscriminator
    ? sanitizeAamvaCode(data.documentDiscriminator, 25)
    : normalizeAlphanumeric(data.documentDiscriminator, 8, 25, 10);
  const inventoryControlNumber = data.inventoryControlNumber
    ? sanitizeAamvaCode(data.inventoryControlNumber, 25)
    : normalizeAlphanumeric(data.inventoryControlNumber, 10, 25, 11);

  const dlClass = sanitizeUpper(data.dlClass || "", 8);
  const restrictions = sanitizeUpper(data.restrictions || "NONE", 40);
  const endorsement = sanitizeUpper(data.endorsement || "NONE", 40);
  const donor = data.donor === "Y" ? "1" : "0";

  const elements: string[] = [];

  // Mandatory identifiers
  elements.push(`DAQ${licenseNumber}`);
  // Last name - include only if provided
  if (sourceLastName) {
    elements.push(`DCS${lastName}`);
    elements.push(`DDE${sourceLastName.length > 40 ? "T" : "N"}`);
  }

  // Name structure - prefer combined first/middle input when present for scanner consistency
  if (sourceFirstName) {
    elements.push(`DAC${firstName}`);
    elements.push(`DDF${sourceFirstName.length > 40 ? "T" : "N"}`);
  }
  // Middle name - include only if provided
  if (sourceMiddleName) {
    elements.push(`DAD${middleName}`);
    elements.push(`DDG${sourceMiddleName.length > 40 ? "T" : "N"}`);
  }

  if (data.nameSuffix && data.nameSuffix !== "NONE") {
    elements.push(`DCU${sanitizeUpper(data.nameSuffix, 10)}`);
  }

  // Dates
  elements.push(`DBD${issueDate}`);
  elements.push(`DBB${dob}`);
  elements.push(`DBA${expiryDate}`);

  // Physical profile
  elements.push(`DBC${data.gender || "9"}`);
  elements.push(`DAY${sanitizeUpper(data.eyeColor || "UNK", 3)}`);
  elements.push(`DAU${formatHeightInches(data.height)}`);

  const weight = formatWeight(data.weight || FALLBACKS.WEIGHT_LBS);
  if (weight) {
    elements.push(`DAW${weight}`);
  }

  const hairColor = fields?.hasHairColor
    ? data.hairColor
    : fields?.hasHairColorOnDL
      ? data.hairColorOnDL
      : "";
  if (hairColor) {
    elements.push(`DAZ${sanitizeUpper(hairColor, 3)}`);
  }
  if (fields?.hasRace && data.race) {
    elements.push(`DAY${sanitizeUpper(data.race, 2)}`);
  }

  // Address
  elements.push(`DAG${sanitizeUpper(data.streetAddress || FALLBACKS.STREET, 80)}`);
  if (data.addressLine2) {
    elements.push(`DAH${sanitizeUpper(data.addressLine2, 80)}`);
  }
  elements.push(`DAI${sanitizeUpper(data.city || FALLBACKS.CITY, 40)}`);
  elements.push(`DAJ${stateCode}`);
  elements.push(`DAK${normalizePostalCode(data.postalCode)}`);

  // Standard/REAL ID
  if (fields?.hasDD !== false) {
    elements.push(`DCF${documentDiscriminator}`);
  }
  elements.push("DCGUSA");
  const compliance = (data.complianceType || "").toUpperCase().substring(0, 1);
  const allowedCompliance = ["A", "B", "F", "Q", "V"];
  elements.push(`DDA${allowedCompliance.includes(compliance) ? compliance : AAMVA_REAL_ID_COMPLIANCE}`);
  elements.push(`DDB${revisionDate}`);
  elements.push(`DCI${sanitizeUpper(fullStateName, 40)}`);
  if (stateCode !== "CO") {
    elements.push(`DCK${inventoryControlNumber}`);
  }

  if (dlClass) {
    elements.push(`DCA${dlClass}`);
  }

  elements.push(`DCB${restrictions !== "" ? restrictions : "NONE"}`);
  elements.push(`DCD${endorsement !== "" ? endorsement : "NONE"}`);
  if (stateCode !== "WA") {
    elements.push(`DDK${donor}`);
  }

  if (stateCode === "NJ") {
    elements.push(`ZVA${sanitizeAamvaCode(data.option2?.trim() || "REN", 40)}`);
    elements.push(`ZVB${sanitizeAamvaCode(data.option3?.trim() || "24.00", 40)}`);
  }

  return `DL${elements.join(AAMVA_CONTROL.LF)}${AAMVA_CONTROL.CR}`;
}


interface BuildHeaderArgs {
  iin: string;
  aamvaVersion: string;
  jurisdictionVersion: string;
  dlSubfileLength: number;
}

export function buildHeader({
  iin,
  aamvaVersion,
  jurisdictionVersion,
  dlSubfileLength,
}: BuildHeaderArgs): string {
  const version = aamvaVersion.padStart(2, "0");
  const jurVersion = jurisdictionVersion.padStart(2, "0");
  const numEntries = 1;

  const fixedHeader =
    "@" +
    AAMVA_CONTROL.LF +
    AAMVA_CONTROL.RS +
    AAMVA_CONTROL.CR +
    "ANSI " +
    iin +
    version +
    jurVersion +
    padZero(numEntries, 2);

  const entryDescriptorLength = 10 * numEntries;
  const headerLength = fixedHeader.length + entryDescriptorLength;
  const dlOffset = headerLength;

  return fixedHeader + "DL" + padZero(dlOffset, 4) + padZero(dlSubfileLength, 4);
}
