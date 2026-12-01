import { describe, expect, it } from "vitest";
import { generateDD, generateICN } from "@/lib/documentGenerators";
import { DEFAULT_AAMVA_DATA, generateRandomData } from "@/lib/aamvaData";
import { generateDLNumber } from "@/lib/calculators";
import { STATE_CONFIGS } from "@/lib/stateConfigs";
import { getCalculatorPrerequisiteError, getMissingBarcodeFields } from "@/lib/generatorValidation";

describe("California document discriminator", () => {
  it("uses the issue date, five random digits, fixed AAFD code, and expiry year", () => {
    const dd = generateDD("CA", "01092025", "01092028");

    expect(dd).toMatch(/^01\/09\/2025\d{5}\/AAFD\/28$/);
  });

  it("uses the issue year, day of year, DL number, and fixed 0401 ICN suffix", () => {
    expect(generateICN("CA", "D1234567", "08252021")).toBe("21237D12345670401");
  });
});

describe("Alabama ICN and DL class", () => {
  it("uses the document number, random digits, issue year, day of year, and 01 suffix", () => {
    const icn = generateICN("AL", "50764683", "08262023");

    expect(icn).toMatch(/^50764683\d{5}2323801$/);
  });

  it("sets the generated DL class to NONE", () => {
    expect(generateRandomData("AL").dlClass).toBe("NONE");
  });
});

describe("Alabama hair color field", () => {
  it("shows the ANSI hair color field for both revisions", () => {
    const alabama = STATE_CONFIGS.find((state) => state.code === "AL");

    expect(alabama?.revisions.map((revision) => revision.fields.hasHairColor)).toEqual([true, true]);
  });
});

describe("Florida ICN", () => {
  it("uses the fixed 0100 prefix followed by 12 random digits", () => {
    expect(generateICN("FL", "H655435851100", "04112020")).toMatch(/^0100\d{12}$/);
  });
});

describe("Alaska DD and ICN", () => {
  it("embeds the issue date in YYMMDD format in the DD", () => {
    expect(generateDD("AK", "08262020")).toMatch(/^\d{7} \d{3}200826[A-Z]{3}-[01]$/);
  });

  it("uses a 1000 prefix followed by six random digits in the ICN", () => {
    expect(generateICN("AK")).toMatch(/^1000\d{6}$/);
  });
});

describe("Maryland 2021 identifiers", () => {
  it("uses MD followed by 11 digits for the 2021 DL number", () => {
    expect(generateDLNumber("MD", undefined, "MD_2021")).toMatch(/^MD-\d{11}$/);
  });

  it("uses nine alphanumeric characters for the 2021 DD", () => {
    expect(generateDD("MD", undefined, undefined, undefined, undefined, "MD_2021")).toMatch(/^[A-Z0-9]{9}$/);
  });

  it("uses 101 followed by seven digits for the 2021 ICN", () => {
    expect(generateICN("MD", undefined, undefined, undefined, "MD_2021")).toMatch(/^101\d{7}$/);
  });

  it("preserves the previous Maryland formats for the 2016 revision", () => {
    expect(generateDLNumber("MD", undefined, "MD_2016")).toMatch(/^[A-Z]-\d{3}-\d{3}-\d{3}-\d{3}$/);
    expect(generateDD("MD", undefined, undefined, undefined, undefined, "MD_2016")).toMatch(/^[A-Z]{2}\d{12}$/);
    expect(generateICN("MD", undefined, undefined, undefined, "MD_2016")).toMatch(/^[A-Z]{2}\d{16}$/);
  });

  it("uses the 2021 identifier formats when generating Maryland form data", () => {
    const data = generateRandomData("MD", "MD_2021");

    expect(data.licenseNumber).toMatch(/^MD-\d{11}$/);
    expect(data.documentDiscriminator).toMatch(/^[A-Z0-9]{9}$/);
    expect(data.inventoryControlNumber).toMatch(/^101\d{7}$/);
  });
});

describe("Arizona DL number", () => {
  it("uses a fixed D prefix in generated form data", () => {
    expect(generateRandomData("AZ").licenseNumber).toMatch(/^D\d{8}$/);
  });

  it("uses a fixed D prefix when recalculated", () => {
    expect(generateDLNumber("AZ")).toMatch(/^D\d{8}$/);
  });
});

describe("Arkansas identifiers", () => {
  it("uses a fixed 9 prefix followed by eight random digits", () => {
    expect(generateRandomData("AR").licenseNumber).toMatch(/^9\d{8}$/);
    expect(generateDLNumber("AR")).toMatch(/^9\d{8}$/);
  });

  it("uses the Arkansas DD and ICN formats when randomizing form data", () => {
    const data = generateRandomData("AR");

    expect(data.documentDiscriminator).toMatch(/^\d{9,10} \d{4}$/);
    expect(data.inventoryControlNumber).toMatch(/^02101\d{11}$/);
  });

  it("generates a DD with 9 or 10 digits, a space, and four digits", () => {
    expect(generateDD("AR", "08262020")).toMatch(/^\d{9,10} \d{4}$/);
  });

  it("uses the 02101 prefix followed by eleven random digits for ICN", () => {
    expect(generateICN("AR", "935713596", "08262020")).toMatch(/^02101\d{11}$/);
  });
});

describe("Ohio identifiers", () => {
  it("uses nine random digits for DD", () => {
    expect(generateDD("OH")).toMatch(/^\d{9}$/);
  });

  it("uses one random letter followed by eight digits for ICN", () => {
    expect(generateICN("OH")).toMatch(/^[A-Z]\d{8}$/);
  });

  it("uses the Ohio DD and ICN formats when randomizing form data", () => {
    const data = generateRandomData("OH");

    expect(data.documentDiscriminator).toMatch(/^\d{9}$/);
    expect(data.inventoryControlNumber).toMatch(/^[A-Z]\d{8}$/);
  });
});

describe("New Jersey identifiers", () => {
  it("uses the last-name initial and 14 digits for the DL number", () => {
    expect(generateDLNumber("NJ", "Doe")).toMatch(/^D\d{14}$/);
    expect(generateDLNumber("NJ")).toBe("");
  });

  it("uses option 1, issue year, day of year, 0000, and four digits for DD", () => {
    expect(generateDD("NJ", "08262020", undefined, undefined, "WV")).toMatch(/^WV20202390000\d{4}$/);
  });

  it("uses the last-name initial, 13 alphanumeric characters, and 8M01 for ICN", () => {
    expect(generateICN("NJ", undefined, undefined, "Doe")).toMatch(/^D[A-Z0-9]{13}8M01$/);
  });

  it("does not calculate dependent identifiers without their required inputs", () => {
    expect(generateDD("NJ", "08262020")).toBe("");
    expect(generateDD("NJ", "02302020", undefined, undefined, "WV")).toBe("");
    expect(generateICN("NJ")).toBe("");
    expect(generateDD("AK", "02302020")).toBe("");
    expect(generateDD("YT", undefined, undefined, undefined)).toBe("");
    expect(generateICN("CA", "D1234567", "02302020")).toBe("");
    expect(generateICN("NE")).toBe("");
  });

  it("generates related New Jersey values from the same random last name and option", () => {
    const data = generateRandomData("NJ");

    expect(data.licenseNumber).toMatch(new RegExp(`^${data.lastName?.charAt(0)}\\d{14}$`));
    expect(data.documentDiscriminator).toMatch(/^WV\d{7}0000\d{4}$/);
    expect(data.inventoryControlNumber).toMatch(new RegExp(`^${data.lastName?.charAt(0)}[A-Z0-9]{13}8M01$`));
    expect(data.option1).toBe("WV");
  });
});

describe("barcode creation requirements", () => {
  it("requires a first name, last name, and a valid date of birth", () => {
    expect(getMissingBarcodeFields({
      ...DEFAULT_AAMVA_DATA,
      firstName: "",
      firstMiddleName: "",
      lastName: "",
      dateOfBirth: "02301970",
    })).toEqual(["First name", "Last name", "Valid birth date (MMDDYYYY)"]);
  });

  it("validates Canadian birth dates in YYYYMMDD format", () => {
    expect(getMissingBarcodeFields({
      ...DEFAULT_AAMVA_DATA,
      dateOfBirth: "20200229",
    }, "YYYYMMDD")).toEqual([]);
  });

  it("accepts a valid U.S. birth date in MMDDYYYY format", () => {
    expect(getMissingBarcodeFields({
      ...DEFAULT_AAMVA_DATA,
      dateOfBirth: "01151970",
    })).toEqual([]);
  });
});

describe("calculator prerequisite errors", () => {
  it("reports missing or invalid issue dates before calculating DD", () => {
    const newJersey = { ...DEFAULT_AAMVA_DATA, stateCode: "NJ", issueDate: "", option1: "" };
    expect(getCalculatorPrerequisiteError("dd", newJersey)).toBe("DD calculation error. Incorrect issue date!");
    expect(getCalculatorPrerequisiteError("dd", { ...newJersey, issueDate: "02302020" })).toBe("DD calculation error. Incorrect issue date!");
    expect(getCalculatorPrerequisiteError("dd", { ...newJersey, issueDate: "08262020" })).toBe("DD calculation error. Incorrect Option 1!");
    expect(getCalculatorPrerequisiteError("dd", { ...newJersey, issueDate: "08262020", option1: "WV" })).toBeNull();
  });

  it("requires the surname for New Jersey DL and ICN calculations", () => {
    const newJersey = { ...DEFAULT_AAMVA_DATA, stateCode: "NJ", lastName: "" };
    expect(getCalculatorPrerequisiteError("dlNumber", newJersey)).toBe("DL number calculation error. Incorrect Last name!");
    expect(getCalculatorPrerequisiteError("icn", newJersey)).toBe("ICN calculation error. Incorrect Last name!");
  });

  it("requires the DL number and issue date where ICN depends on them", () => {
    const california = { ...DEFAULT_AAMVA_DATA, stateCode: "CA", issueDate: "02302020", licenseNumber: "" };
    expect(getCalculatorPrerequisiteError("icn", california)).toBe("ICN calculation error. Incorrect issue date!");
    expect(getCalculatorPrerequisiteError("icn", { ...california, issueDate: "08262020" })).toBe("ICN calculation error. Incorrect DL Number!");
    expect(getCalculatorPrerequisiteError("icn", { ...california, issueDate: "08262020", licenseNumber: "D1234567" })).toBeNull();
  });

  it("requires a DL number before calculating Yukon DD", () => {
    expect(getCalculatorPrerequisiteError("dd", {
      ...DEFAULT_AAMVA_DATA,
      stateCode: "YT",
      licenseNumber: "",
    })).toBe("DD calculation error. Incorrect DL Number!");
  });
});
