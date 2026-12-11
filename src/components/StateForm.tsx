import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Shuffle, Info, Check, Star } from "lucide-react";
import { 
  EYE_COLORS, 
  EYE_COLORS_ON_DL,
  HAIR_COLORS, 
  HAIR_COLORS_ON_DL,
  GENDER_OPTIONS,
  COMPLIANCE_TYPES,
  RACE_OPTIONS,
  NAME_SUFFIXES,
  AAMVAData, 
  generateRandomData,
  inchesToCm,
  lbsToKg,
} from "@/lib/aamvaData";
import { generateColoradoAuditInfo, generateDD, generateICN, generateWashingtonAuditInfo } from "@/lib/documentGenerators";
import { STATE_CONFIGS, StateConfig, StateRevision, getStateConfig, isWashingtonAuditRevision } from "@/lib/stateConfigs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getCalculatorPrerequisiteError, getMissingBarcodeFields } from "@/lib/generatorValidation";
import {
  generateDLNumber,
  generateFirstName,
  generateMiddleName,
  generateLastName,
  generateFirstMiddleName,
  formatMichiganDLNumber,
  calculateIssueDate,
  calculateExpiryDate,
} from "@/lib/calculators";

interface StateFormProps {
  data: AAMVAData;
  onChange: (data: AAMVAData) => void;
  onCreate?: () => void;
}

const randomDigits = (length: number) => Array.from({ length }, () => Math.floor(Math.random() * 10)).join("");
const LOUISIANA_ISSUING_OFFICES = ["022", "021", "025", "032", "027", "029", "033", "026", "035", "031", "024", "023", "034"];

export function StateForm({ data, onChange, onCreate }: StateFormProps) {
  const [stateConfig, setStateConfig] = useState<StateConfig | null>(null);
  const [revision, setRevision] = useState<StateRevision | null>(null);
  const [calculationWarning, setCalculationWarning] = useState("");
  const calculationWarningRef = useRef<HTMLDivElement>(null);
  const requiredFieldsNoticeRef = useRef<HTMLDivElement>(null);
  const hasWashingtonAuditFormat = data.stateCode === "WA" && isWashingtonAuditRevision(data.revisionId);
  const hasColoradoAuditFormat = data.stateCode === "CO";

  useEffect(() => {
    const config = getStateConfig(data.stateCode);
    if (config) {
      setStateConfig(config);
      const rev = config.revisions.find(r => r.id === data.revisionId) || config.revisions[0];
      setRevision(rev);
      if (rev && rev.id !== data.revisionId) {
        onChange({ ...data, revisionId: rev.id });
      }
    }
  }, [data.stateCode]);

  const updateField = (field: keyof AAMVAData, value: string) => {
    setCalculationWarning("");
    if (hasColoradoAuditFormat && field === "issueDate") {
      onChange({ ...data, issueDate: value, auditInfo: generateColoradoAuditInfo(value) });
      return;
    }
    if (["FL", "IL", "KY"].includes(data.stateCode) && field === "issueDate") {
      onChange({
        ...data,
        issueDate: value,
        documentDiscriminator: "",
        ...(data.stateCode === "KY" ? { expirationDate: calculateExpiryDate(value, data.stateCode, data.dateOfBirth) } : {}),
      });
      return;
    }
    if (data.stateCode === "KY" && field === "dateOfBirth") {
      onChange({
        ...data,
        dateOfBirth: value,
        expirationDate: calculateExpiryDate(data.issueDate, data.stateCode, value),
      });
      return;
    }
    if (data.stateCode === "KY" && field === "expirationDate") {
      onChange({ ...data, expirationDate: value });
      return;
    }
    if (["IL", "KY"].includes(data.stateCode) && field === "lastName") {
      onChange({
        ...data,
        lastName: value,
        licenseNumber: "",
        ...(data.stateCode === "IL" ? { inventoryControlNumber: "" } : {}),
      });
      return;
    }
    if (data.stateCode === "IL" && field === "licenseNumber") {
      onChange({ ...data, licenseNumber: value, inventoryControlNumber: "" });
      return;
    }
    if (hasWashingtonAuditFormat && ["issueDate", "licenseNumber", "auditInfo"].includes(field)) {
      const nextData = { ...data, [field]: value, documentDiscriminator: "" };
      if (field === "issueDate") nextData.auditInfo = "";
      onChange(nextData);
      return;
    }
    if (data.stateCode === "MO" && ["issueDate", "licenseNumber"].includes(field)) {
      const nextData = { ...data, [field]: value };
      if (field === "issueDate") nextData.documentDiscriminator = "";
      nextData.inventoryControlNumber = "";
      onChange(nextData);
      return;
    }
    if (data.stateCode === "NC" && field === "licenseNumber") {
      onChange({ ...data, licenseNumber: value, inventoryControlNumber: "" });
      return;
    }
    if (data.stateCode === "NJ" && ["issueDate", "option1"].includes(field)) {
      onChange({ ...data, [field]: value, documentDiscriminator: "" });
      return;
    }
    if (field === "licenseNumber" && data.stateCode === "YT") {
      onChange({ ...data, licenseNumber: value, documentDiscriminator: `${value.replace(/\D/g, "") || value}R0` });
      return;
    }
    onChange({ ...data, [field]: value });
  };

  const handleStateChange = (stateCode: string) => {
    setCalculationWarning("");
    const config = getStateConfig(stateCode);
    if (config) {
      const rev = config.revisions[0];
      const revDateClean = rev.revisionDate.replace(/\//g, "");
      const stateDefaults = stateCode === "AB" ? {
        firstName: "LARRY", middleName: "PETER", lastName: "TERRELL", firstMiddleName: "",
        streetAddress: "452 SCIMITAR BAY NW", city: "CALGARY", postalCode: "T3L 1S7",
        dateOfBirth: "19890819", issueDate: "20210114", expirationDate: "20260819",
        licenseNumber: "165785-754", dlClass: "5", gender: "1", height: "175", weight: "169",
        documentDiscriminator: "0571-54946", restrictions: "NONE", endorsement: "NONE",
        eyeColor: "BRO", hairColor: "BRO", hairColorOnDL: "BRO",
      } : generateRandomData(stateCode, rev.id);
      onChange({
        ...data,
        ...stateDefaults,
        stateCode,
        revisionId: rev.id,
        ...(stateCode === "CO" ? { race: "" } : {}),
        revisionDate: rev.fields.hasRevisionDate && rev.fields.revisionDates ? "" : revDateClean,
      });
    }
  };

  const handleRevisionChange = (revisionId: string) => {
    if (stateConfig) {
      const rev = stateConfig.revisions.find(r => r.id === revisionId);
      if (rev) {
        setRevision(rev);
        const revDateClean = rev.revisionDate.replace(/\//g, "");
        onChange({ ...data, revisionId, revisionDate: rev.fields.hasRevisionDate && rev.fields.revisionDates ? "" : revDateClean });
      }
    }
  };

  const handleRandomize = () => {
    const randomData = generateRandomData(data.stateCode, data.revisionId);
    onChange({ ...data, ...randomData });
  };

  const handleGenerateDD = () => {
    const prerequisiteError = getCalculatorPrerequisiteError("dd", data, revision?.fields.dateFormat);
    if (prerequisiteError) {
      setCalculationWarning(prerequisiteError);
      return;
    }
    const value = generateDD(data.stateCode, data.issueDate, data.expirationDate, data.licenseNumber, data.option1, data.revisionId, data.auditInfo);
    if (!value) {
      setCalculationWarning("DD calculation error. Incorrect required details!");
      return;
    }
    setCalculationWarning("");
    updateField("documentDiscriminator", value);
  };

  const handleGenerateICN = () => {
    const prerequisiteError = getCalculatorPrerequisiteError("icn", data, revision?.fields.dateFormat);
    if (prerequisiteError) {
      setCalculationWarning(prerequisiteError);
      return;
    }
    const value = generateICN(
      data.stateCode,
      data.licenseNumber,
      data.issueDate,
      data.lastName,
      data.revisionId,
      data.dateOfBirth,
      revision?.fields.dateFormat,
    );
    if (!value) {
      setCalculationWarning("ICN calculation error. Incorrect required details!");
      return;
    }
    setCalculationWarning("");
    updateField("inventoryControlNumber", value);
  };

  const handleCalcDLNumber = () => {
    const prerequisiteError = getCalculatorPrerequisiteError("dlNumber", data, revision?.fields.dateFormat);
    if (prerequisiteError) {
      setCalculationWarning(prerequisiteError);
      return;
    }
    setCalculationWarning("");
    const licenseNumber = generateDLNumber(
      data.stateCode,
      data.lastName,
      data.revisionId,
      data.dateOfBirth,
      revision?.fields.dateFormat,
      data.firstName.trim() || data.firstMiddleName.split(",", 1)[0].trim(),
      data.middleName.trim() || data.firstMiddleName.split(",", 2)[1]?.trim(),
    );
    updateField(
      "licenseNumber",
      data.stateCode === "MI" ? formatMichiganDLNumber(licenseNumber) : licenseNumber,
    );
  };
  const handleCalcFirstName = () => updateField("firstName", generateFirstName(data.gender));
  const handleCalcMiddleName = () => updateField("middleName", generateMiddleName(data.gender));
  const handleCalcLastName = () => updateField("lastName", generateLastName());
  const handleCalcFirstMiddleName = () => updateField("firstMiddleName", generateFirstMiddleName(data.gender));
  const handleCalcAuditInfo = () => {
    if (hasColoradoAuditFormat) {
      const prerequisiteError = getCalculatorPrerequisiteError("auditInfo", data, revision?.fields.dateFormat);
      if (prerequisiteError) {
        setCalculationWarning(prerequisiteError);
        return;
      }
      updateField("auditInfo", generateColoradoAuditInfo(data.issueDate));
      return;
    }
    if (hasWashingtonAuditFormat) {
      const prerequisiteError = getCalculatorPrerequisiteError("auditInfo", data, revision?.fields.dateFormat);
      if (prerequisiteError) {
        setCalculationWarning(prerequisiteError);
        return;
      }
      updateField("auditInfo", generateWashingtonAuditInfo(data.issueDate, data.revisionId));
      return;
    }
    updateField("auditInfo", randomDigits(4));
  };
  const handleCalcIssuingOffice = () => updateField("issuingOffice", LOUISIANA_ISSUING_OFFICES[Math.floor(Math.random() * LOUISIANA_ISSUING_OFFICES.length)]);
  const handleCalcBirthDate = () => {
    const generated = generateRandomData(data.stateCode);
    if (generated.dateOfBirth) updateField("dateOfBirth", generated.dateOfBirth);
  };

  const handleCalcIssueDate = () => {
    const issueDate = calculateIssueDate(data.stateCode, data.revisionId);
    onChange({
      ...data,
      issueDate,
      expirationDate: calculateExpiryDate(issueDate, data.stateCode, data.dateOfBirth),
      ...(hasWashingtonAuditFormat ? { auditInfo: "", documentDiscriminator: "" } : {}),
      ...(hasColoradoAuditFormat ? { auditInfo: generateColoradoAuditInfo(issueDate) } : {}),
      ...(["FL", "IL", "KY"].includes(data.stateCode) ? { documentDiscriminator: "" } : {}),
      ...(data.stateCode === "MO" ? { documentDiscriminator: "", inventoryControlNumber: "" } : {}),
      ...(data.stateCode === "NJ" ? { documentDiscriminator: "" } : {}),
    });
  };

  const handleCalcExpiryDate = () => {
    if (data.issueDate.length === 8) {
      updateField("expirationDate", calculateExpiryDate(data.issueDate, data.stateCode, data.dateOfBirth));
    }
  };

  const fields = revision?.fields;
  const missingBarcodeFields = getMissingBarcodeFields(data, fields?.dateFormat);
  useEffect(() => {
    if (calculationWarning) {
      calculationWarningRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [calculationWarning]);

  const handleCreate = () => {
    if (missingBarcodeFields.length > 0) {
      requiredFieldsNoticeRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      setCalculationWarning(`Complete these required fields before creating: ${missingBarcodeFields.join(", ")}.`);
      return;
    }
    setCalculationWarning("");
    onCreate?.();
  };
  const isCanadian = stateConfig?.country === "Canada";
  const auditInfoDescription = hasColoradoAuditFormat
    ? "CODL_0_ + issue date plus 1 day (MMDDYY) + 5 random digits"
    : data.revisionId === "WA_2025"
      ? "P + date of issue (MMDDYY) + 6 random digits"
      : "Random letter + date of issue (MMDDYY) + 6 random digits";
  const icnDescription = data.stateCode === "NJ"
    ? "First letter of last name + 13 letters/digits + 8M01"
    : data.stateCode === "IL"
      ? "First 12 characters of DL number + 6 random letters/digits + 01"
    : data.stateCode === "KY"
      ? "'04601' + 11 random digits"
    : data.stateCode === "MO"
      ? "Issue year (YY) + day of year plus 1 (3 digits) + DL number + '0101'"
    : data.stateCode === "NC"
      ? "DL number + 'NC' + 4 random letters/digits + '01'"
    : data.stateCode === "CT"
      ? "DL Number + 'CT' + special code"
    : data.stateCode === "DE"
      ? "0110 + 12 digits"
    : data.stateCode === "HI"
      ? "Issue date + 6 days (YYYYMMDD) + _053001_2_ + digits"
    : hasWashingtonAuditFormat
      ? auditInfoDescription
    : data.stateCode === "GA" && data.revisionId === "GA_2019"
      ? "1000 + 7 random digits"
    : data.stateCode === "MD" && data.revisionId === "MD_2021"
      ? "'101' + 7 digits"
    : data.stateCode === "AL"
    ? "Document number + 5 random digits + 2-digit issue year + 3-digit day of year + 01"
    : data.stateCode === "FL"
      ? "0100 + 12 random digits"
      : data.stateCode === "AK"
        ? "10 digits: 1000 + 6 random digits"
        : data.stateCode === "AR"
          ? "02101 + 11 random digits"
          : data.stateCode === "CA"
            ? "2-digit issue year + 3-digit day of year + DL number + 0401"
            : data.stateCode === "OH"
              ? "1 random letter + 8 random digits"
              : "Inventory Control Number";
  const dlNumberDescription = data.stateCode === "NJ"
    ? "First letter of last name + 14 digits"
    : data.stateCode === "IL"
      ? "First letter of last name + 11 random digits"
    : data.stateCode === "KY"
      ? "First letter of last name + 8 random digits"
    : data.stateCode === "MO"
      ? "1 letter + 9 digits"
    : data.stateCode === "NC"
      ? "5 zeros + 7 random digits"
    : hasWashingtonAuditFormat
      ? "WDL + 8 random digits and letters + B"
    : data.stateCode === "CT"
      ? "Month of birth: 01-12 (odd birth year) or 13-24 (even birth year) + 7 random digits"
    : data.stateCode === "DE"
      ? "7 digits"
    : data.stateCode === "GA" && data.revisionId === "GA_2019"
      ? "9 random digits"
    : data.stateCode === "MD" && data.revisionId === "MD_2021"
      ? "MD + 11 digits"
    : data.stateCode === "AR"
      ? "9 followed by 8 random digits"
    : "State-specific format";
  const ddDescription = data.stateCode === "NJ"
    ? "Option 1 + issue year (YYYY) + day of year + 0000 + 4 digits"
    : data.stateCode === "IL"
      ? "Issue date (YYYYMMDD) + 3 random digits + 2 random letters + 4 random digits"
    : data.stateCode === "KY"
      ? "Issue date (YYYYMMDD) + 8 random digits + ' 01111'"
    : data.stateCode === "MO"
      ? "Issue year (YY) + '14' + 4 digits + '00' + 2 digits"
    : data.stateCode === "NC"
      ? "'001' + 7 random digits"
    : data.stateCode === "FL"
      ? "1 random letter + 2 random digits + issue date (YYMMDD) + 4 random digits"
    : hasWashingtonAuditFormat
      ? "Document number + audit information"
    : data.stateCode === "CT"
      ? "YYMMDD (issue date) + 6 digits + 01MV + 1 random letter + 1 random digit"
    : data.stateCode === "DE"
      ? "L + issue date (YYYYMMDD) + 6 digits + letter"
    : data.stateCode === "HI"
      ? "Issue date (YYYYMMDD) + digits and letters"
    : data.stateCode === "GA" && data.revisionId === "GA_2019"
      ? "11 random digits + '00' + 5 random digits"
    : data.stateCode === "MD" && data.revisionId === "MD_2021"
      ? "9 digits"
    : data.stateCode === "AK"
      ? "7 digits + space + 3 digits + issue date (YYMMDD) + 3 letters + -0 or -1"
      : data.stateCode === "AR"
        ? "9 or 10 digits + space + 4 digits"
        : data.stateCode === "OH"
          ? "9 random digits"
          : "Document Discriminator";
  const calculatorTooltip = (format: string, fieldName: string) =>
    `${format}. You can click on the calculator icon to calculate ${fieldName} automatically!`;
  const formatAlbertaLicense = (value: string) => {
    const enteredDigits = value.replace(/\D/g, "");
    const digits = (enteredDigits.startsWith("1") ? enteredDigits : `1${enteredDigits}`).slice(0, 9);
    return digits.length > 6 ? `${digits.slice(0, 6)}-${digits.slice(6)}` : digits;
  };
  const formatAlbertaDD = (value: string) => {
    const enteredDigits = value.replace(/\D/g, "");
    const digits = (enteredDigits.startsWith("0") ? enteredDigits : `0${enteredDigits}`).slice(0, 9);
    return digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits;
  };

  const CalcIcon = ({ onClick, tooltip }: { onClick: () => void; tooltip?: string }) => {
    const button = (
      <button
        onClick={onClick}
        className="ml-1 inline-flex h-5 w-5 shrink-0 items-center justify-center text-black transition-colors hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
        type="button"
        aria-label="Calculate"
      >
        <svg className="h-3.5 w-3.5" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true">
          <path
            fillRule="evenodd"
            d="M152 0h208c53 0 96 43 96 96v320c0 53-43 96-96 96H152c-53 0-96-43-96-96V96c0-53 43-96 96-96Zm-15 38c-22 0-40 18-40 40v356c0 22 18 40 40 40h238c22 0 40-18 40-40V78c0-22-18-40-40-40H137Z"
          />
          <rect x="120" y="63" width="272" height="100" rx="48" />
          <rect x="118" y="196" width="73" height="74" rx="29" />
          <rect x="218" y="196" width="73" height="74" rx="29" />
          <rect x="318" y="196" width="73" height="74" rx="29" />
          <rect x="118" y="284" width="73" height="74" rx="29" />
          <rect x="218" y="284" width="73" height="74" rx="29" />
          <rect x="318" y="284" width="73" height="161" rx="29" />
          <rect x="118" y="372" width="73" height="73" rx="29" />
          <rect x="218" y="372" width="73" height="73" rx="29" />
        </svg>
      </button>
    );

    return tooltip ? (
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent><p className="text-xs">{tooltip}</p></TooltipContent>
      </Tooltip>
    ) : button;
  };

  const InfoIcon = ({ text }: { text: string }) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Info className="h-3.5 w-3.5 text-muted-foreground ml-0.5 inline" />
      </TooltipTrigger>
      <TooltipContent><p className="text-xs">{text}</p></TooltipContent>
    </Tooltip>
  );

  // Scanner badges matching pdf417.pro exactly
  const scanners = [
    { name: "Scandit", variant: "outline" as const },
    { name: "Show-Me ID", variant: "warning" as const },
    { name: "FIDScan", variant: "outline" as const },
    { name: "Veriscan", variant: "outline" as const },
    { name: "Uscan.pro", variant: "outline" as const },
  ];

  return (
    <div className="state-form-controls overflow-visible font-mono">
      <div className="bg-white px-4 pb-3 pt-3 text-center sm:px-6 lg:pb-2 lg:pt-2">
        {/* State & revision selector row */}
        <div className="mb-1 flex flex-wrap items-center justify-center gap-2">
          <Select value={data.stateCode} onValueChange={handleStateChange}>
            <SelectTrigger className="h-9 w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-[300px]">
              {STATE_CONFIGS.filter((state) => !state.comingSoon).map((state) => (
                <SelectItem key={state.code} value={state.code}>
                  {state.name} ({state.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {stateConfig && stateConfig.revisions.length > 1 && (
            <Select value={data.revisionId} onValueChange={handleRevisionChange}>
              <SelectTrigger className="h-9 w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {stateConfig.revisions.map((rev) => (
                  <SelectItem key={rev.id} value={rev.id}>{rev.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button variant="outline" size="sm" onClick={handleRandomize} className="gap-1.5 rounded-full bg-card text-xs">
            <Shuffle className="h-3.5 w-3.5" />
            Random
          </Button>
        </div>

        {/* State name heading */}
        <h2 className="text-lg font-medium tracking-tight text-slate-800 sm:text-xl">{stateConfig?.name || "Select State"}</h2>
        
        {/* Revision info with gold star */}
        {revision && revision.displayRevision !== false && revision.revisionDate && (
          <p className="mt-0.5 text-xs text-slate-700">
            Rev. {revision.revisionDate} ({revision.aamvaVersion}{revision.jurisdictionVersion})
            {revision.realIdCompliant && (
              <span
                role="img"
                aria-label="REAL ID Compliant"
                title="REAL ID Compliant"
                className="ml-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-white align-middle"
              >
                <Star className="h-3 w-3 fill-current" />
              </span>
            )}
          </p>
        )}

        {/* Scanner badges - exactly like pdf417.pro */}
        <div className="mt-1 mb-0 flex flex-wrap items-center justify-center gap-1">
          {scanners.map((s) => (
            <span
              key={s.name}
              className={
                s.variant === "warning"
                  ? "scanner-badge-orange"
                  : "scanner-badge-green"
              }
            >
              {s.name} <Check className="h-3 w-3" />
            </span>
          ))}
        </div>
      </div>

      {/* Form fields - matching pdf417.pro exact layout */}
      <div className="state-form-fields space-y-3 rounded-md border border-slate-300 bg-slate-50 p-3 sm:p-4 lg:space-y-2 lg:p-4 [&_input]:text-[16px] [&_label]:text-[16px] [&_[role=combobox]]:text-[16px]">
        <div ref={requiredFieldsNoticeRef} className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-1.5 text-sm leading-5 text-amber-950" role="status">
          <p>
            {missingBarcodeFields.length > 0
              ? `Still needed: ${missingBarcodeFields.join(", ")}.`
              : "Required details are complete."}
          </p>
        </div>
        {calculationWarning && (
          <div ref={calculationWarningRef} className="rounded-lg border border-rose-400 bg-rose-50 px-5 py-4 text-lg leading-relaxed text-rose-900" role="alert">
            {calculationWarning}
          </div>
        )}

        {/* Row 1: DL Number | First name | Last name | Middle name */}
        <div className="state-form-standard-grid">
          <div>
            <Label className="text-xs flex items-center">
              DL Number <InfoIcon text={dlNumberDescription} /> <CalcIcon onClick={handleCalcDLNumber} tooltip={calculatorTooltip(dlNumberDescription, "number")} />
            </Label>
            <Input
              value={data.licenseNumber}
              onChange={(e) => updateField(
                "licenseNumber",
                data.stateCode === "AB"
                  ? formatAlbertaLicense(e.target.value)
                  : data.stateCode === "MI"
                    ? formatMichiganDLNumber(e.target.value)
                    : e.target.value.toUpperCase(),
              )}
              placeholder={data.stateCode === "AB" ? "165785-754" : data.stateCode === "AR" ? "935713596" : "D1234567"}
              className="h-9 text-sm mt-1"
            />
          </div>
          {fields?.hasFirstMiddleCombined ? (
            <>
              <div>
                <Label className="text-xs flex items-center">
                  Last name <CalcIcon onClick={handleCalcLastName} />
                </Label>
                <Input value={data.lastName} onChange={(e) => updateField("lastName", e.target.value.toUpperCase())} placeholder="Doe" className="h-9 text-sm mt-1" />
              </div>
              <div>
                <Label className="text-xs flex items-center">
                  First & Middle name <CalcIcon onClick={handleCalcFirstMiddleName} />
                </Label>
                <Input
                  value={data.firstMiddleName}
                  onChange={(e) => {
                    setCalculationWarning("");
                    const value = e.target.value.toUpperCase();
                    const [firstName = "", middleName = ""] = value.split(",", 2).map((part) => part.trim());
                    onChange({ ...data, firstMiddleName: value, firstName, middleName });
                  }}
                  placeholder="JOHN,MICHAEL"
                  className="h-9 text-sm mt-1"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <Label className="text-xs flex items-center">
                  First name <CalcIcon onClick={handleCalcFirstName} />
                </Label>
                <Input value={data.firstName} onChange={(e) => updateField("firstName", e.target.value.toUpperCase())} placeholder="John" className="h-9 text-sm mt-1" />
              </div>
              <div>
                <Label className="text-xs flex items-center">
                  Last name <CalcIcon onClick={handleCalcLastName} />
                </Label>
                <Input value={data.lastName} onChange={(e) => updateField("lastName", e.target.value.toUpperCase())} placeholder="Doe" className="h-9 text-sm mt-1" />
              </div>
              {fields?.hasMiddleName !== false && (
                <div>
                  <Label className="text-xs flex items-center">
                    Middle name <InfoIcon text="Optional" /> <CalcIcon onClick={handleCalcMiddleName} />
                  </Label>
                  <Input value={data.middleName} onChange={(e) => updateField("middleName", e.target.value.toUpperCase())} placeholder="" className="h-9 text-sm mt-1" />
                </div>
              )}
            </>
          )}
        </div>

        {/* Row 2: Address | City | Zip code | DL Class | Sex | Donor */}
        <div className="state-form-address-grid">
          <div className="col-span-2 sm:col-span-1">
            <Label className="text-xs">Address</Label>
            <Input value={data.streetAddress} onChange={(e) => updateField("streetAddress", e.target.value.toUpperCase())} placeholder="516 Anson Ct" className="h-9 text-sm mt-1" />
          </div>
          <div>
            <Label className="text-xs">City</Label>
            <Input value={data.city} onChange={(e) => updateField("city", e.target.value.toUpperCase())} placeholder="Ronhert Park" className="h-9 text-sm mt-1" />
          </div>
          <div>
            <Label className="text-xs">Zip code</Label>
            <Input value={data.postalCode} onChange={(e) => updateField("postalCode", isCanadian ? e.target.value.toUpperCase().replace(/[^A-Z0-9 ]/g, "").slice(0, 7) : e.target.value.replace(/\D/g, "").slice(0, 9))} placeholder={isCanadian ? "A1A 1A1" : "875420000"} maxLength={isCanadian ? 7 : 9} className="h-9 text-sm mt-1" />
          </div>
          {fields?.hasDLClass && (
            <div>
              <Label className="text-xs">DL Class</Label>
              <Input value={data.dlClass} onChange={(e) => updateField("dlClass", e.target.value.toUpperCase())} placeholder="C" maxLength={5} className="h-9 text-sm mt-1" />
            </div>
          )}
          <div>
            <Label className="text-xs">Sex</Label>
            <Select value={data.gender} onValueChange={(v) => updateField("gender", v)}>
              <SelectTrigger className="h-9 text-sm mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GENDER_OPTIONS.map((g) => (
                  <SelectItem key={g.code} value={g.code}>{g.short}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {fields?.hasDonor && (
            <div>
              <Label className="text-xs">Donor (Y/N)</Label>
              <Select value={data.donor} onValueChange={(v) => updateField("donor", v)}>
                <SelectTrigger className="h-9 text-sm mt-1" aria-label="Donor">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="N">No</SelectItem>
                  <SelectItem value="Y">Yes</SelectItem>
                </SelectContent>
              </Select>
              <p className="mt-1 text-[10px] text-muted-foreground">Yes = Y · No = N</p>
            </div>
          )}
          <div className="hidden">
            <Label className="text-xs">Compliance Type</Label>
            <Select value={data.complianceType} onValueChange={(v) => updateField("complianceType", v)}>
              <SelectTrigger className="h-9 text-sm mt-1" aria-label="Compliance Type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COMPLIANCE_TYPES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1 text-[11px] text-muted-foreground">
              <strong>F</strong> = Fully Compliant (REAL ID). Encoded in the barcode as DDA.
            </p>
          </div>
        </div>

        {/* Row 3: Birth date | Issue date | Expiry date | DD | ICN */}
        <div className={`grid grid-cols-2 gap-2 ${data.stateCode === "CO" ? "sm:grid-cols-4" : data.stateCode === "MI" ? "sm:grid-cols-6" : fields?.ddInDetailsRow || data.stateCode === "HI" ? "sm:grid-cols-3" : "sm:grid-cols-5"}`}>
          <div>
            <Label className="text-xs flex items-center">
              Birth date <InfoIcon text={`${fields?.dateFormat === "YYYYMMDD" ? "YYYYMMDD" : "MMDDYYYY"} format`} /> <CalcIcon onClick={handleCalcBirthDate} />
            </Label>
            <Input value={data.dateOfBirth} onChange={(e) => updateField("dateOfBirth", e.target.value.replace(/\D/g, "").slice(0, 8))} placeholder={fields?.dateFormat === "YYYYMMDD" ? "19890819" : "01151970"} maxLength={8} className="h-9 text-sm mt-1" />
          </div>
          <div>
            <Label className="text-xs flex items-center">
              Issue date <InfoIcon text={fields?.dateFormat === "YYYYMMDD" ? "YYYYMMDD" : "MMDDYYYY"} /> <CalcIcon onClick={handleCalcIssueDate} />
            </Label>
            <Input value={data.issueDate} onChange={(e) => updateField("issueDate", e.target.value.replace(/\D/g, "").slice(0, 8))} placeholder={fields?.dateFormat === "YYYYMMDD" ? "20210114" : "08262021"} maxLength={8} className="h-9 text-sm mt-1" />
          </div>
          <div>
            <Label className="text-xs flex items-center">
              Expiry date <InfoIcon text={data.stateCode === "KY"
                ? "Auto-calculated; editable. Enter MMDDYYYY to override."
                : `${fields?.dateFormat === "YYYYMMDD" ? "YYYYMMDD" : "MMDDYYYY"}; auto-calculated`} /> <CalcIcon onClick={handleCalcExpiryDate} />
            </Label>
            <Input value={data.expirationDate} onChange={(e) => updateField("expirationDate", e.target.value.replace(/\D/g, "").slice(0, 8))} placeholder={data.stateCode === "KY" ? "MMDDYYYY" : fields?.dateFormat === "YYYYMMDD" ? "20260708" : "01152026"} maxLength={8} className="h-9 text-sm mt-1" />
          </div>
          {fields?.hasDD && !fields?.ddInDetailsRow && (
            <div>
              <Label className="text-xs flex items-center">
                DD <InfoIcon text={ddDescription} /> <CalcIcon onClick={handleGenerateDD} tooltip={calculatorTooltip(ddDescription, "DD")} />
              </Label>
              <Input
                value={data.documentDiscriminator}
                onChange={(e) => updateField(
                  "documentDiscriminator",
                  data.stateCode === "AB"
                    ? formatAlbertaDD(e.target.value)
                    : data.stateCode === "MI"
                      ? e.target.value.replace(/\D/g, "").slice(0, 13)
                      : e.target.value,
                )}
                placeholder={data.stateCode === "AB" ? "0571-54946" : data.stateCode === "MI" ? "1234567890123" : "Click calculator"}
                maxLength={data.stateCode === "MI" ? 13 : undefined}
                className="h-9 text-[16px] mt-1"
              />
            </div>
          )}
          {fields?.hasICN && (
            <div className={data.stateCode === "MI" ? "lg:col-span-2" : undefined}>
              <Label className="text-xs flex items-center">
                {data.stateCode === "HI" ? "Audit Info" : "ICN"} <InfoIcon text={icnDescription} /> <CalcIcon onClick={handleGenerateICN} tooltip={calculatorTooltip(icnDescription, "ICN")} />
              </Label>
              <Input value={data.inventoryControlNumber} onChange={(e) => updateField("inventoryControlNumber", e.target.value)} placeholder="Click calculator" className="h-9 text-[16px] mt-1" />
            </div>
          )}
          {fields?.hasAuditInfo && (
            <div>
              <Label className="text-xs flex items-center">
                Audit info
                <InfoIcon text={hasWashingtonAuditFormat || hasColoradoAuditFormat ? auditInfoDescription : "Louisiana audit information"} />
                <CalcIcon
                  onClick={handleCalcAuditInfo}
                  tooltip={hasWashingtonAuditFormat || hasColoradoAuditFormat ? calculatorTooltip(auditInfoDescription, "data") : undefined}
                />
              </Label>
              <Input
                value={data.auditInfo}
                onChange={(e) => updateField(
                  "auditInfo",
                  hasColoradoAuditFormat
                    ? e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, "").slice(0, 19)
                    : hasWashingtonAuditFormat
                      ? e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 13)
                      : e.target.value.replace(/\D/g, "").slice(0, 4),
                )}
                placeholder={hasColoradoAuditFormat ? "CODL_0_MMDDYY_#####" : hasWashingtonAuditFormat ? `${data.revisionId === "WA_2025" ? "P" : "R"}MMDDYY######` : "4174"}
                maxLength={hasColoradoAuditFormat ? 19 : hasWashingtonAuditFormat ? 13 : 4}
                className="h-9 text-[11px] mt-1"
              />
            </div>
          )}
        </div>

        {data.stateCode === "NJ" && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <Label className="text-xs flex items-center">
                Option 1 <InfoIcon text="Used with the issue date to calculate New Jersey DD." />
              </Label>
              <Input
                value={data.option1}
                onChange={(e) => updateField("option1", e.target.value.toUpperCase())}
                placeholder="WV"
                className="h-9 text-sm mt-1"
              />
            </div>
            <div>
              <Label className="text-xs flex items-center">
                Option 2 <InfoIcon text="Encoded as New Jersey jurisdiction field ZVA." />
              </Label>
              <Input
                value={data.option2}
                onChange={(e) => updateField("option2", e.target.value.toUpperCase())}
                placeholder="REN"
                className="h-9 text-sm mt-1"
              />
            </div>
            <div>
              <Label className="text-xs flex items-center">
                Option 3 <InfoIcon text="Encoded as New Jersey jurisdiction field ZVB." />
              </Label>
              <Input
                value={data.option3}
                onChange={(e) => updateField("option3", e.target.value)}
                placeholder="24.00"
                className="h-9 text-sm mt-1"
              />
            </div>
          </div>
        )}

        {/* Row 4: Restrictions | Endorsement | Height | Weight */}
        <div className="state-form-standard-grid">
          {fields?.hasDD && fields?.ddInDetailsRow && (
            <div>
              <Label className="text-xs flex items-center">DD <InfoIcon text={ddDescription} /> <CalcIcon onClick={handleGenerateDD} tooltip={calculatorTooltip(ddDescription, "DD")} /></Label>
              <Input
                value={data.documentDiscriminator}
                onChange={(e) => updateField(
                  "documentDiscriminator",
                  data.stateCode === "AB"
                    ? formatAlbertaDD(e.target.value)
                    : data.stateCode === "MI"
                      ? e.target.value.replace(/\D/g, "").slice(0, 13)
                      : e.target.value,
                )}
                placeholder={data.stateCode === "MI" ? "1234567890123" : "0571-54946"}
                maxLength={data.stateCode === "MI" ? 13 : undefined}
                className="h-9 text-[9px] mt-1"
              />
            </div>
          )}
          {fields?.hasRace && fields?.raceInDetailsRow && (
            <div>
              <Label className="text-xs">Race (ANSI D-20)</Label>
              <Select value={data.race} onValueChange={(v) => updateField("race", v)}>
                <SelectTrigger className="h-9 text-xs mt-1">
                  <SelectValue placeholder="== Select ==" />
                </SelectTrigger>
                <SelectContent>
                  {RACE_OPTIONS.map((r) => (
                    <SelectItem key={r.code} value={r.code}>{r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {fields?.hasRestrictions && (
            <div>
              <Label className="text-xs">Restrictions</Label>
              <Input value={data.restrictions} onChange={(e) => updateField("restrictions", e.target.value.toUpperCase())} placeholder="NONE" className="h-9 text-sm mt-1" />
            </div>
          )}
          {fields?.hasEndorsement && (
            <div>
              <Label className="text-xs">Endorsement</Label>
              <Input value={data.endorsement} onChange={(e) => updateField("endorsement", e.target.value.toUpperCase())} placeholder="NONE" className="h-9 text-sm mt-1" />
            </div>
          )}
          <div>
            <Label className="text-xs">Height ({fields?.heightUnit === "cm" ? "cm" : "in."})</Label>
            <div className="relative">
              <Input value={data.height} onChange={(e) => updateField("height", e.target.value.replace(/\D/g, "").slice(0, fields?.heightUnit === "cm" ? 3 : 2))} placeholder={fields?.heightUnit === "cm" ? "175" : "69"} maxLength={fields?.heightUnit === "cm" ? 3 : 2} className="h-9 text-sm mt-1 pr-16" />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground mt-0.5">
                {fields?.heightUnit === "cm" ? "cm" : `≈ ${inchesToCm(parseInt(data.height) || 0)} cm`}
              </span>
            </div>
          </div>
          {fields?.hasEyeColor && fields?.eyeInDetailsRow && (
            <div>
              <Label className="text-xs">Eye (ANSI D-20)</Label>
              <Select value={data.eyeColor} onValueChange={(v) => updateField("eyeColor", v)}>
                <SelectTrigger className="h-9 text-xs mt-1"><SelectValue placeholder="== Select ==" /></SelectTrigger>
                <SelectContent>
                  {EYE_COLORS.map((c) => <SelectItem key={c.code} value={c.code}>{c.code} ({c.name})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          {fields?.hasWeight && !fields?.weightInAppearanceRow && (
            <div>
            <Label className="text-xs">Weight ({fields?.weightUnit === "kg" ? "kg." : "lb."})</Label>
              <div className="relative">
                <Input value={data.weight} onChange={(e) => updateField("weight", e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="169" maxLength={3} className="h-9 text-sm mt-1 pr-16" />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground mt-0.5">
                  {fields?.weightUnit === "kg" ? "kg" : `≈ ${lbsToKg(parseInt(data.weight) || 0)} kg`}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Row 5: Eye/Hair Colors - 4 cols like pdf417.pro */}
        <div className="state-form-standard-grid">
          {fields?.hasWeight && fields?.weightInAppearanceRow && (
            <div>
              <Label className="text-xs">Weight ({fields?.weightUnit === "kg" ? "kg." : "lb."})</Label>
              <div className="relative">
                <Input value={data.weight} onChange={(e) => updateField("weight", e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="169" maxLength={3} className="h-9 text-sm mt-1 pr-16" />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground mt-0.5">≈ {lbsToKg(parseInt(data.weight) || 0)} kg</span>
              </div>
            </div>
          )}
          {fields?.hasEyeColorOnDL && (
            <div>
              <Label className="text-xs">Eye (as on DL)</Label>
              <Select value={data.eyeColorOnDL} onValueChange={(v) => updateField("eyeColorOnDL", v)}>
                <SelectTrigger className="h-9 text-xs mt-1">
                  <SelectValue placeholder="== Select ==" />
                </SelectTrigger>
                <SelectContent>
                  {EYE_COLORS_ON_DL.map((c) => (
                    <SelectItem key={c.code} value={c.code}>{c.code} ({c.name})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {fields?.hasEyeColor && !fields?.eyeInDetailsRow && (
            <div>
              <Label className="text-xs">Eye (ANSI D-20)</Label>
              <Select value={data.eyeColor} onValueChange={(v) => updateField("eyeColor", v)}>
                <SelectTrigger className="h-9 text-xs mt-1">
                  <SelectValue placeholder="== Select ==" />
                </SelectTrigger>
                <SelectContent>
                  {EYE_COLORS.map((c) => (
                    <SelectItem key={c.code} value={c.code}>{c.code} ({c.name})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {fields?.hasHairColorOnDL && (
            <div>
              <Label className="text-xs">Hair (as on DL)</Label>
              <Select value={data.hairColorOnDL} onValueChange={(v) => updateField("hairColorOnDL", v)}>
                <SelectTrigger className="h-9 text-xs mt-1">
                  <SelectValue placeholder="== Select ==" />
                </SelectTrigger>
                <SelectContent>
                  {HAIR_COLORS_ON_DL.map((c) => (
                    <SelectItem key={c.code} value={c.code}>{c.code} ({c.name})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {fields?.hasHairColor && (
            <div>
              <Label className="text-xs">Hair (ANSI D-20)</Label>
              <Select value={data.hairColor} onValueChange={(v) => updateField("hairColor", v)}>
                <SelectTrigger className="h-9 text-xs mt-1">
                  <SelectValue placeholder="== Select ==" />
                </SelectTrigger>
                <SelectContent>
                  {HAIR_COLORS.map((c) => (
                    <SelectItem key={c.code} value={c.code}>{c.code} ({c.name})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {fields?.hasAddressLine2 && (
            <div>
              <Label className="text-xs">Address (2nd line)</Label>
              <Input value={data.addressLine2 ?? ""} onChange={(e) => updateField("addressLine2", e.target.value.toUpperCase())} placeholder="Unit 4" className="h-9 text-sm mt-1" />
            </div>
          )}
          {fields?.hasIssuingOffice && (
            <div>
              <Label className="text-xs flex items-center">Issuing Office <InfoIcon text="Enter the 3-digit Louisiana issuing office number, or use the calculator to generate one" /> <CalcIcon onClick={handleCalcIssuingOffice} /></Label>
              <Input
                value={data.issuingOffice}
                onChange={(e) => updateField("issuingOffice", e.target.value.replace(/\D/g, "").slice(0, 3))}
                placeholder="033"
                maxLength={3}
                inputMode="numeric"
                className="h-9 text-sm mt-1"
              />
            </div>
          )}
          {fields?.hasParish && (
            <div>
              <Label className="text-xs">Parish</Label>
              <Input value={data.parish} onChange={(e) => updateField("parish", e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="52" maxLength={2} className="h-9 text-sm mt-1" />
            </div>
          )}
        </div>

        {/* Row 6: Race, Name Suffix, Revision Date, Safe Driver (conditional) */}
        {((fields?.hasRace && !fields?.raceInDetailsRow) || fields?.hasNameSuffix || fields?.hasSafeDriver || fields?.hasRevisionDate) && (
          <div className="state-form-standard-grid">
            {fields?.hasRace && !fields?.raceInDetailsRow && (
              <div>
                <Label className="text-xs">Race (ANSI D-20)</Label>
                <Select value={data.race} onValueChange={(v) => updateField("race", v)}>
                  <SelectTrigger className="h-9 text-xs mt-1">
                    <SelectValue placeholder="== Select ==" />
                  </SelectTrigger>
                  <SelectContent>
                    {RACE_OPTIONS.map((r) => (
                      <SelectItem key={r.code} value={r.code}>{r.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {fields?.hasNameSuffix && (
              <div>
                <Label className="text-xs">Name Suffix</Label>
                <Select value={data.nameSuffix} onValueChange={(v) => updateField("nameSuffix", v)}>
                  <SelectTrigger className="h-9 text-xs mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {NAME_SUFFIXES.map((s) => (
                      <SelectItem key={s.code || "none"} value={s.code}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {fields?.hasRevisionDate && fields.revisionDates && (
              <div>
                <Label className="text-xs">Revision date</Label>
                <Select value={data.revisionDate} onValueChange={(v) => updateField("revisionDate", v)}>
                  <SelectTrigger className="h-9 text-xs mt-1">
                    <SelectValue placeholder="== Select ==" />
                  </SelectTrigger>
                  <SelectContent>
                    {fields.revisionDates.map((rd) => (
                      <SelectItem key={rd} value={rd}>{rd}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {fields?.hasSafeDriver && (
              <div>
                <Label className="text-xs">Safe Driver</Label>
                <Select value={data.safeDriver} onValueChange={(v) => updateField("safeDriver", v)}>
                  <SelectTrigger className="h-9 text-xs mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Y">Yes</SelectItem>
                    <SelectItem value="N">No</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        )}

        {/* Create button - centered like pdf417.pro */}
        <div className="flex justify-center pt-1 pb-0">
          <Button type="button" onClick={handleCreate} className="h-11 rounded-full px-10 text-sm font-semibold shadow-md shadow-primary/20">
            Create
          </Button>
        </div>
      </div>
    </div>
  );
}
