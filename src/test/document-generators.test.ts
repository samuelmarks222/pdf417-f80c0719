import { describe, expect, it } from "vitest";
import {
  generateColoradoAuditInfo,
  generateDD,
  generateICN,
  generateWashingtonAuditInfo,
  isValidColoradoAuditInfo,
} from "@/lib/documentGenerators";
import { DEFAULT_AAMVA_DATA, generateRandomData } from "@/lib/aamvaData";
import { calculateExpiryDate, calculateIssueDate, formatMichiganDLNumber, generateDLNumber } from "@/lib/calculators";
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

describe("Colorado identifiers", () => {
  it("generates a seven-digit DD", () => {
    expect(generateDD("CO")).toMatch(/^\d{7}$/);
  });

  it("formats audit info with the issue date plus one day and five random digits", () => {
    const auditInfo = generateColoradoAuditInfo("08262020");

    expect(auditInfo).toMatch(/^CODL_0_082720_\d{5}$/);
    expect(isValidColoradoAuditInfo(auditInfo, "08262020")).toBe(true);
    expect(isValidColoradoAuditInfo(auditInfo, "08272020")).toBe(false);
    expect(generateColoradoAuditInfo("02282020")).toMatch(/^CODL_0_022920_\d{5}$/);
  });

  it("generates Colorado data without an ICN and with matching DD and audit info", () => {
    const data = generateRandomData("CO", "CO_2022");

    expect(data.documentDiscriminator).toMatch(/^\d{7}$/);
    expect(data.inventoryControlNumber).toBe("");
    expect(isValidColoradoAuditInfo(data.auditInfo ?? "", data.issueDate)).toBe(true);
  });

  it("shows audit info and race while omitting the ICN for both revisions", () => {
    const colorado = STATE_CONFIGS.find((state) => state.code === "CO");

    expect(colorado?.revisions.map(({ fields }) => [
      fields.hasAuditInfo,
      fields.hasICN,
      fields.hasRace,
      fields.ddInDetailsRow,
      fields.raceInDetailsRow,
    ])).toEqual([
      [true, false, true, true, true],
      [true, false, true, true, true],
    ]);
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

  it("uses a letter, two digits, the issue date in YYMMDD format, and four digits for the DD", () => {
    expect(generateDD("FL", "08262020")).toMatch(/^[A-Z]\d{2}200826\d{4}$/);
    expect(generateDD("FL")).toBe("");
    expect(generateDD("FL", "02302020")).toBe("");
  });

  it("uses the generated issue date in Florida random data", () => {
    const data = generateRandomData("FL");
    const issueDate = data.issueDate ?? "";
    const issueDateYYMMDD = `${issueDate.slice(6, 8)}${issueDate.slice(0, 4)}`;

    expect(data.documentDiscriminator).toMatch(new RegExp(`^[A-Z]\\d{2}${issueDateYYMMDD}\\d{4}$`));
  });

  it("requires a valid issue date and matching DD for Florida", () => {
    const florida = {
      ...DEFAULT_AAMVA_DATA,
      stateCode: "FL",
      issueDate: "08262020",
      documentDiscriminator: "A122008261234",
    };

    expect(getCalculatorPrerequisiteError("dd", { ...florida, issueDate: "" }))
      .toBe("DD calculation error. Incorrect issue date!");
    expect(getMissingBarcodeFields(florida)).not.toContain("Valid DD matching issue date");
    expect(getMissingBarcodeFields({ ...florida, issueDate: "08272020" }))
      .toContain("Valid DD matching issue date");
  });
});

describe("Illinois identifiers", () => {
  it("uses the last-name initial and eleven random digits for DL number", () => {
    expect(generateDLNumber("IL", "Doe")).toMatch(/^D\d{11}$/);
    expect(generateDLNumber("IL", "")).toBe("");
  });

  it("includes the issue date in YYYYMMDD format followed by the required random groups in DD", () => {
    expect(generateDD("IL", "08262021")).toMatch(/^20210826\d{3}[A-Z]{2}\d{4}$/);
    expect(generateDD("IL", "02302021")).toBe("");
  });

  it("uses the DL number, six random alphanumerics, and 01 for ICN", () => {
    expect(generateICN("IL", "D83877907578")).toMatch(/^D83877907578[A-Z0-9]{6}01$/);
    expect(generateICN("IL", "D123")).toBe("");
  });

  it("generates matching DL, DD, and ICN values in random form data", () => {
    const data = generateRandomData("IL", "IL");
    const issueDateYYYYMMDD = `${data.issueDate.slice(4, 8)}${data.issueDate.slice(0, 4)}`;

    expect(data.licenseNumber).toMatch(new RegExp(`^${data.lastName[0]}\\d{11}$`));
    expect(data.documentDiscriminator).toMatch(new RegExp(`^${issueDateYYYYMMDD}\\d{3}[A-Z]{2}\\d{4}$`));
    expect(data.inventoryControlNumber).toMatch(new RegExp(`^${data.licenseNumber}[A-Z0-9]{6}01$`));
  });

  it("validates the DL, issue-date DD, and ICN formats", () => {
    const illinois = {
      ...DEFAULT_AAMVA_DATA,
      stateCode: "IL",
      lastName: "Doe",
      issueDate: "08262021",
      licenseNumber: "D83877907578",
      documentDiscriminator: "20210826494MG4931",
      inventoryControlNumber: "D83877907578IL09TL01",
    };

    expect(getCalculatorPrerequisiteError("dlNumber", { ...illinois, lastName: "" }))
      .toBe("DL number calculation error. Last Name is not specified!");
    expect(getCalculatorPrerequisiteError("dd", { ...illinois, issueDate: "" }))
      .toBe("DD calculation error. Incorrect issue date!");
    expect(getCalculatorPrerequisiteError("icn", { ...illinois, licenseNumber: "" }))
      .toBe("ICN calculation error. Incorrect DL Number!");
    expect(getMissingBarcodeFields(illinois)).not.toContain("Valid DL number matching last name");
    expect(getMissingBarcodeFields(illinois)).not.toContain("Valid DD matching issue date");
    expect(getMissingBarcodeFields(illinois)).not.toContain("Valid ICN matching DL number");
    expect(getMissingBarcodeFields({ ...illinois, documentDiscriminator: "20210827494MG4931" }))
      .toContain("Valid DD matching issue date");
    expect(getMissingBarcodeFields({ ...illinois, inventoryControlNumber: "D83877907578IL09TL02" }))
      .toContain("Valid ICN matching DL number");
  });
});

describe("Kentucky identifiers", () => {
  it("calculates expiry from the month after birth and four years after issue", () => {
    expect(calculateExpiryDate("03162023", "KY", "04301992")).toBe("05302027");
    expect(calculateExpiryDate("03162023", "KY", "12311992")).toBe("01312027");
    expect(calculateExpiryDate("03162023", "KY", "01311992")).toBe("02282027");
    expect(calculateExpiryDate("03162023", "KY", "02301992")).toBe("");
  });

  it("uses the last-name initial followed by eight digits for the DL number", () => {
    expect(generateDLNumber("KY", "Doe")).toMatch(/^D\d{8}$/);
    expect(generateDLNumber("KY", "")).toBe("");
  });

  it("uses the fixed ICN prefix followed by eleven digits", () => {
    expect(generateICN("KY")).toMatch(/^04601\d{11}$/);
  });

  it("uses the issue date, eight random digits, a space, and the fixed DD suffix", () => {
    expect(generateDD("KY", "01222022")).toMatch(/^20220122\d{8} 01111$/);
    expect(generateDD("KY")).toBe("");
    expect(generateDD("KY", "02302022")).toBe("");
  });

  it("generates related Kentucky identifiers from the same surname and issue date", () => {
    const data = generateRandomData("KY", "KY_2018");
    const issueDate = data.issueDate ?? "";
    const issueDateYYYYMMDD = `${issueDate.slice(4, 8)}${issueDate.slice(0, 4)}`;

    expect(data.licenseNumber).toMatch(new RegExp(`^${data.lastName?.[0]}\\d{8}$`));
    expect(data.inventoryControlNumber).toMatch(/^04601\d{11}$/);
    expect(data.documentDiscriminator).toMatch(new RegExp(`^${issueDateYYYYMMDD}\\d{8} 01111$`));
    expect(data.expirationDate).toBe(calculateExpiryDate(issueDate, "KY", data.dateOfBirth));
  });

  it("requires the surname for DL calculation and validates the displayed formats", () => {
    const kentucky = {
      ...DEFAULT_AAMVA_DATA,
      stateCode: "KY",
      lastName: "Doe",
      issueDate: "01222022",
      licenseNumber: "D12345678",
      inventoryControlNumber: "0460112345678901",
      documentDiscriminator: "2022012288217092 01111",
    };

    expect(getCalculatorPrerequisiteError("dlNumber", { ...kentucky, lastName: "" }))
      .toBe("DL number calculation error. Incorrect Last name!");
    expect(getCalculatorPrerequisiteError("dd", { ...kentucky, issueDate: "" }))
      .toBe("DD calculation error. Incorrect issue date!");
    expect(getMissingBarcodeFields(kentucky)).not.toContain("Valid DL number matching last name");
    expect(getMissingBarcodeFields(kentucky)).not.toContain("Valid ICN");
    expect(getMissingBarcodeFields(kentucky)).not.toContain("Valid DD matching issue date");
    expect(getMissingBarcodeFields({ ...kentucky, documentDiscriminator: "2022012388217092 01111" }))
      .toContain("Valid DD matching issue date");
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

describe("Hawaii identifiers", () => {
  it("uses YYYYMMDD, twelve digits, a hyphen, and four letters for DD", () => {
    expect(generateDD("HI", "08262020")).toMatch(/^20200826\d{12}-[A-Z]{4}$/);
    expect(generateDD("HI", "02302020")).toBe("");
  });

  it("adds six days to the issue date before generating the ICN", () => {
    expect(generateICN("HI", undefined, "08272020")).toMatch(/^20200902_053001_2_\d{3}$/);
    expect(generateICN("HI", undefined, "")).toBe("");
  });

  it("generates Hawaii DD and ICN from the same issue date", () => {
    const data = generateRandomData("HI", "HI");
    const issueYear = Number(data.issueDate?.slice(4, 8));
    const issueMonth = Number(data.issueDate?.slice(0, 2));
    const issueDay = Number(data.issueDate?.slice(2, 4));
    const dateAfterSixDays = new Date(0);
    dateAfterSixDays.setUTCFullYear(issueYear, issueMonth - 1, issueDay + 6);
    const expectedDate = `${dateAfterSixDays.getUTCFullYear()}${String(dateAfterSixDays.getUTCMonth() + 1).padStart(2, "0")}${String(dateAfterSixDays.getUTCDate()).padStart(2, "0")}`;

    expect(data.documentDiscriminator).toMatch(/^\d{8}\d{12}-[A-Z]{4}$/);
    expect(data.inventoryControlNumber).toMatch(new RegExp(`^${expectedDate}_053001_2_\\d{3}$`));
  });
});

describe("Connecticut identifiers", () => {
  it("uses the birth month and birth-year parity in the DL number", () => {
    expect(generateDLNumber("CT", undefined, "CT", "01151970")).toMatch(/^13\d{7}$/);
    expect(generateDLNumber("CT", undefined, "CT", "01151971")).toMatch(/^01\d{7}$/);
    expect(generateDLNumber("CT", undefined, "CT", "")).toBe("");
  });

  it("uses the issue date, fixed DD code, a random letter, and a random digit", () => {
    expect(generateDD("CT", "08262020")).toMatch(/^200826\d{6}01MV[A-Z]\d$/);
  });

  it("builds the ICN from the DL number and fixed Connecticut code", () => {
    expect(generateICN("CT", "137010702")).toBe("137010702CT3ENV01");
    expect(generateICN("CT")).toBe("");
  });

  it("generates related Connecticut identifiers from the same birth date and DL number", () => {
    const data = generateRandomData("CT", "CT");
    const birthYear = Number(data.dateOfBirth?.slice(4, 8));
    const birthMonth = Number(data.dateOfBirth?.slice(0, 2)) + (birthYear % 2 === 0 ? 12 : 0);

    expect(data.licenseNumber).toMatch(new RegExp(`^${String(birthMonth).padStart(2, "0")}\\d{7}$`));
    expect(data.documentDiscriminator).toMatch(/^\d{6}\d{6}01MV[A-Z]\d$/);
    expect(data.inventoryControlNumber).toBe(`${data.licenseNumber}CT3ENV01`);
  });
});

describe("Delaware identifiers", () => {
  it("uses seven digits for the DL number", () => {
    expect(generateDLNumber("DE")).toMatch(/^\d{7}$/);
  });

  it("uses L, the YYYYMMDD issue date, six digits, and a letter for DD", () => {
    expect(generateDD("DE", "08262020")).toMatch(/^L20200826\d{6}[A-Z]$/);
    expect(generateDD("DE", "02302020")).toBe("");
  });

  it("uses 0110 followed by twelve digits for ICN", () => {
    expect(generateICN("DE")).toMatch(/^0110\d{12}$/);
  });

  it("generates Delaware identifiers with the requested formats", () => {
    const data = generateRandomData("DE", "DE");

    expect(data.licenseNumber).toMatch(/^\d{7}$/);
    expect(data.documentDiscriminator).toMatch(/^L\d{8}\d{6}[A-Z]$/);
    expect(data.inventoryControlNumber).toMatch(/^0110\d{12}$/);
  });
});

describe("Georgia 2019 identifiers", () => {
  it("uses the 2019 DL, DD, and ICN formats", () => {
    expect(generateDLNumber("GA", undefined, "GA_2019")).toMatch(/^0\d{8}$/);
    expect(generateDD("GA", undefined, undefined, undefined, undefined, "GA_2019")).toMatch(/^\d{11}00\d{5}$/);
    expect(generateICN("GA", undefined, undefined, undefined, "GA_2019")).toMatch(/^1000\d{7}$/);
  });

  it("uses the 2019 formats when generating random form data", () => {
    const data = generateRandomData("GA", "GA_2019");

    expect(data.licenseNumber).toMatch(/^0\d{8}$/);
    expect(data.documentDiscriminator).toMatch(/^\d{11}00\d{5}$/);
    expect(data.inventoryControlNumber).toMatch(/^1000\d{7}$/);
  });

  it("uses the leading-zero DL format while preserving 2015 DD and ICN formats", () => {
    expect(generateDLNumber("GA", undefined, "GA_2015")).toMatch(/^0\d{8}$/);
    expect(generateRandomData("GA", "GA_2015").licenseNumber).toMatch(/^0\d{8}$/);
    expect(generateDD("GA", undefined, undefined, undefined, undefined, "GA_2015")).toMatch(/^[A-Z]{2}\d{9}$/);
    expect(generateICN("GA", undefined, undefined, undefined, "GA_2015")).toMatch(/^\d{18}$/);
  });

  it("uses the leading-zero DL format when no revision is passed", () => {
    expect(generateDLNumber("GA")).toMatch(/^0\d{8}$/);
    expect(generateRandomData("GA").licenseNumber).toMatch(/^0\d{8}$/);
  });
});

describe("Maryland 2021 identifiers", () => {
  it("uses MD followed by 11 digits for the 2021 DL number", () => {
    expect(generateDLNumber("MD", undefined, "MD_2021")).toMatch(/^MD-\d{11}$/);
  });

  it("uses nine digits for the 2021 DD", () => {
    expect(generateDD("MD", undefined, undefined, undefined, undefined, "MD_2021")).toMatch(/^\d{9}$/);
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
    expect(data.documentDiscriminator).toMatch(/^\d{9}$/);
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

describe("Michigan identifiers", () => {
  it("formats the DL number with a letter and three-digit groups", () => {
    expect(formatMichiganDLNumber("M650630020719")).toBe("M 650 630 020 719");
  });

  it("uses 13 random digits for the DD", () => {
    expect(generateDD("MI")).toMatch(/^\d{13}$/);
  });

  it("generates issue dates in the selected Michigan revision's date range", () => {
    for (const revisionId of ["MI_2011", "MI_2024"]) {
      const generatedDates = [
        calculateIssueDate("MI", revisionId),
        generateRandomData("MI", revisionId).issueDate,
      ];

      for (const value of generatedDates) {
        expect(value).toMatch(/^\d{8}$/);
        const year = Number(value.slice(4, 8));
        if (revisionId === "MI_2011") {
          expect(year).toBeLessThan(2023);
        } else {
          const date = Date.UTC(year, Number(value.slice(0, 2)) - 1, Number(value.slice(2, 4)));
          expect(date).toBeGreaterThan(Date.UTC(2024, 0, 2));
        }
      }
    }
  });

  it("combines the name and birth-date parts into a 13-character DL number", () => {
    expect(generateDLNumber("MI", "Smith", "MI_2024", "05011990", "MMDDYYYY", "John", "Lee"))
      .toBe("S530429518334");
  });

  it("uses 000 for a missing middle name", () => {
    expect(generateDLNumber("MI", "Smith", "MI_2024", "05011990", "MMDDYYYY", "John", ""))
      .toBe("S530429000334");
  });

  it("combines the document number, birth date, and issue date into the Michigan ICN", () => {
    expect(generateICN(
      "MI",
      "S530429518334",
      "08262026",
      "Smith",
      "MI_2024",
      "05011990",
      "MMDDYYYY",
    )).toBe("S5304295183341990050120260826");
  });
});

describe("New Jersey identifiers", () => {
  it("uses the last-name initial and 14 digits for the DL number", () => {
    expect(generateDLNumber("NJ", "Doe")).toMatch(/^D\d{14}$/);
    expect(generateDLNumber("NJ")).toBe("");
  });

  it("uses option 1, issue year, day of year, 0000, and four digits for DD", () => {
    expect(generateDD("NJ", "08262020", undefined, undefined, "WV")).toMatch(/^WV20202390000\d{4}$/);
    expect(generateDD("NJ", "08262020")).toMatch(/^WV20202390000\d{4}$/);
    expect(generateDD("NJ", "08262020", undefined, undefined, "XX")).toMatch(/^XX20202390000\d{4}$/);
  });

  it("uses the last-name initial, 13 alphanumeric characters, and 8M01 for ICN", () => {
    expect(generateICN("NJ", undefined, undefined, "Doe")).toMatch(/^D[A-Z0-9]{13}8M01$/);
  });

  it("does not calculate dependent identifiers without their required inputs", () => {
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
    expect(data.option1).toBe("");
    expect(data.option2).toBe("");
    expect(data.option3).toBe("");
    expect(generateDD("NJ", data.issueDate, undefined, undefined, data.option1)).toMatch(/^WV\d{7}0000\d{4}$/);
    expect(generateRandomData("CA").option2).toBe("");
    expect(generateRandomData("CA").option3).toBe("");
    const newJersey = { ...DEFAULT_AAMVA_DATA, ...data, stateCode: "NJ", revisionId: "NJ" };
    expect(getMissingBarcodeFields(newJersey)).toEqual([]);
    expect(getMissingBarcodeFields({ ...newJersey, documentDiscriminator: "" })).toContain("Valid DD");
  });
});

describe("Washington 2019 document values", () => {
  const revisionId = "WA_2019";
  const issueDate = "08262020";
  const licenseNumber = "WDLHGU90RM6B";
  const auditInfo = "R082620981133";

  it("uses the specified DL number and audit information formats", () => {
    expect(generateDLNumber("WA", "", revisionId)).toMatch(/^WDL[A-Z0-9]{8}B$/);
    expect(generateWashingtonAuditInfo(issueDate)).toMatch(/^[A-Z]082620\d{6}$/);
    expect(generateWashingtonAuditInfo("02302020")).toBe("");
  });

  it("concatenates the DL number and audit information for DD", () => {
    expect(generateDD("WA", issueDate, undefined, licenseNumber, undefined, revisionId, auditInfo))
      .toBe(`${licenseNumber}${auditInfo}`);
    expect(generateDD("WA", issueDate, undefined, "", undefined, revisionId, auditInfo)).toBe("");
    expect(generateDD("WA", issueDate, undefined, licenseNumber, undefined, revisionId, "")).toBe("");
  });

  it("generates consistent DL, audit information, and DD values for random data", () => {
    const data = generateRandomData("WA", revisionId);
    const expectedDate = `${data.issueDate?.slice(0, 4)}${data.issueDate?.slice(6, 8)}`;

    expect(data.licenseNumber).toMatch(/^WDL[A-Z0-9]{8}B$/);
    expect(data.auditInfo).toMatch(/^[A-Z]\d{12}$/);
    expect(data.auditInfo?.slice(1, 7)).toBe(expectedDate);
    expect(data.documentDiscriminator).toBe(`${data.licenseNumber}${data.auditInfo}`);
    expect(STATE_CONFIGS.find((state) => state.code === "WA")?.revisions.map(({ id }) => id))
      .toEqual(["WA_2019", "WA_2025"]);
  });

  it("uses the 2025 revision date, version, fixed audit prefix, and matching identifiers", () => {
    const revision = STATE_CONFIGS.find((state) => state.code === "WA")?.revisions.find(({ id }) => id === "WA_2025");
    const data = generateRandomData("WA", "WA_2025");

    expect(revision).toMatchObject({
      revisionDate: "02/18/2025",
      aamvaVersion: "09",
      jurisdictionVersion: "01",
    });
    expect(revision?.fields.hasAuditInfo).toBe(true);
    expect(revision?.fields.hasICN).toBe(false);
    expect(generateDLNumber("WA", "", "WA_2025")).toMatch(/^WDL[A-Z0-9]{8}B$/);
    expect(generateWashingtonAuditInfo(issueDate, "WA_2025")).toMatch(/^P082620\d{6}$/);
    expect(data.licenseNumber).toMatch(/^WDL[A-Z0-9]{8}B$/);
    expect(data.auditInfo).toMatch(/^P\d{12}$/);
    expect(data.auditInfo?.slice(1, 7)).toBe(`${data.issueDate?.slice(0, 4)}${data.issueDate?.slice(6, 8)}`);
    expect(data.documentDiscriminator).toBe(`${data.licenseNumber}${data.auditInfo}`);
  });
});

describe("Missouri 2020 document values", () => {
  const licenseNumber = "A030863360";
  const issueDate = "12272023";

  it("uses a letter and nine digits for the DL number", () => {
    expect(generateDLNumber("MO")).toMatch(/^[A-Z]\d{9}$/);
  });

  it("uses the issue year and fixed segments for DD", () => {
    expect(generateDD("MO", issueDate)).toMatch(/^2314\d{4}00\d{2}$/);
    expect(generateDD("MO", "02302023")).toBe("");
  });

  it("uses issue year, day-of-year plus one, DL number, and 0101 for ICN", () => {
    expect(generateICN("MO", licenseNumber, issueDate)).toBe("23362A0308633600101");
    expect(generateICN("MO", licenseNumber, "02302023")).toBe("");
    expect(generateICN("MO", "", issueDate)).toBe("");
  });

  it("generates consistent Missouri values when randomizing the form", () => {
    const data = generateRandomData("MO");

    expect(data.licenseNumber).toMatch(/^[A-Z]\d{9}$/);
    expect(data.documentDiscriminator).toMatch(new RegExp(`^${data.issueDate?.slice(6, 8)}14\\d{4}00\\d{2}$`));
    expect(data.inventoryControlNumber).toBe(generateICN("MO", data.licenseNumber, data.issueDate));
  });
});

describe("North Carolina 2014 document values", () => {
  it("enables the standard hair color field", () => {
    expect(STATE_CONFIGS.find((state) => state.code === "NC")?.revisions[0].fields.hasHairColor).toBe(true);
  });

  it("uses five leading zeroes and seven random digits for the DL number", () => {
    expect(generateDLNumber("NC")).toMatch(/^00000\d{7}$/);
  });

  it("uses 001 followed by seven random digits for DD", () => {
    expect(generateDD("NC")).toMatch(/^001\d{7}$/);
  });

  it("uses the DL number, NC, four random alphanumeric characters, and 01 for ICN", () => {
    const dlNumber = "000007164661";

    expect(generateICN("NC", dlNumber)).toMatch(/^000007164661NC[A-Z0-9]{4}01$/);
    expect(generateICN("NC", "123456789012")).toBe("");
    expect(getCalculatorPrerequisiteError("icn", {
      ...DEFAULT_AAMVA_DATA,
      stateCode: "NC",
      licenseNumber: "123456789012",
    })).toBe("ICN calculation error. Incorrect DL Number!");
  });

  it("generates consistent North Carolina values when randomizing the form", () => {
    const data = generateRandomData("NC");

    expect(data.licenseNumber).toMatch(/^00000\d{7}$/);
    expect(data.documentDiscriminator).toMatch(/^001\d{7}$/);
    expect(data.inventoryControlNumber).toMatch(
      new RegExp(`^${data.licenseNumber}NC[A-Z0-9]{4}01$`),
    );
    expect(getMissingBarcodeFields({
      ...DEFAULT_AAMVA_DATA,
      ...data,
      stateCode: "NC",
      revisionId: "NC",
    })).toEqual([]);
    expect(getMissingBarcodeFields({
      ...DEFAULT_AAMVA_DATA,
      ...data,
      stateCode: "NC",
      revisionId: "NC",
      inventoryControlNumber: "",
    })).toContain("Valid ICN");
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
  it("requires a valid issue date and DL number for Missouri identifiers", () => {
    const missouri = { ...DEFAULT_AAMVA_DATA, stateCode: "MO", issueDate: "", licenseNumber: "" };
    expect(getCalculatorPrerequisiteError("dd", missouri))
      .toBe("DD calculation error. Incorrect issue date!");
    expect(getCalculatorPrerequisiteError("icn", missouri))
      .toBe("ICN calculation error. Incorrect issue date!");

    const withIssueDate = { ...missouri, issueDate: "12272023" };
    expect(getCalculatorPrerequisiteError("icn", withIssueDate))
      .toBe("ICN calculation error. Incorrect DL Number!");
    expect(getMissingBarcodeFields(withIssueDate)).toContain("Valid DL number");

    const generated = {
      ...DEFAULT_AAMVA_DATA,
      ...generateRandomData("MO"),
      stateCode: "MO",
      revisionId: "MO",
    };
    expect(getCalculatorPrerequisiteError("dd", generated)).toBeNull();
    expect(getCalculatorPrerequisiteError("icn", generated)).toBeNull();
    expect(getMissingBarcodeFields(generated)).toEqual([]);
  });

  it("requires the Washington 2019 issue date, DL number, and matching audit info", () => {
    const washington = {
      ...DEFAULT_AAMVA_DATA,
      stateCode: "WA",
      revisionId: "WA_2019",
      issueDate: "",
      licenseNumber: "",
      auditInfo: "",
    };
    expect(getCalculatorPrerequisiteError("auditInfo", washington))
      .toBe("Audit info calculation error. Incorrect issue date!");
    expect(getCalculatorPrerequisiteError("dd", washington))
      .toBe("DD calculation error. Incorrect issue date!");

    const withIssueDate = { ...washington, issueDate: "08262020" };
    expect(getCalculatorPrerequisiteError("dd", withIssueDate))
      .toBe("DD calculation error. Incorrect DL Number!");
    const withDlNumber = { ...withIssueDate, licenseNumber: "WDLHGU90RM6B" };
    expect(getCalculatorPrerequisiteError("dd", withDlNumber))
      .toBe("DD calculation error. Incorrect Audit info!");
    expect(getCalculatorPrerequisiteError("dd", { ...withDlNumber, auditInfo: "R082720981133" }))
      .toBe("DD calculation error. Audit info does not match issue date!");
    expect(getCalculatorPrerequisiteError("dd", { ...withDlNumber, auditInfo: "R082620981133" })).toBeNull();
    expect(getMissingBarcodeFields(withIssueDate)).toContain("Valid DL number");
    expect(getMissingBarcodeFields(withDlNumber)).toContain("Valid audit info");
    const withRequiredValues = { ...withDlNumber, auditInfo: "R082620981133" };
    expect(getMissingBarcodeFields(withRequiredValues)).toContain("Valid DD");
    expect(getMissingBarcodeFields({
      ...withRequiredValues,
      documentDiscriminator: `${withRequiredValues.licenseNumber}${withRequiredValues.auditInfo}`,
    })).not.toContain("Valid DD");
  });

  it("requires the fixed P audit prefix for Washington 2025", () => {
    const washington = {
      ...DEFAULT_AAMVA_DATA,
      stateCode: "WA",
      revisionId: "WA_2025",
      issueDate: "08262020",
      licenseNumber: "WDLHGU90RM6B",
      auditInfo: "R082620981133",
    };
    expect(getCalculatorPrerequisiteError("dd", washington))
      .toBe("DD calculation error. Incorrect Audit info!");
    expect(getCalculatorPrerequisiteError("dd", { ...washington, auditInfo: "P082620981133" })).toBeNull();
  });

  it("requires a valid issue date for Hawaii DD and ICN calculations", () => {
    const hawaii = { ...DEFAULT_AAMVA_DATA, stateCode: "HI", issueDate: "" };
    expect(getCalculatorPrerequisiteError("dd", hawaii)).toBe("DD calculation error. Incorrect issue date!");
    expect(getCalculatorPrerequisiteError("icn", hawaii)).toBe("ICN calculation error. Incorrect issue date!");
    expect(getCalculatorPrerequisiteError("dd", { ...hawaii, issueDate: "08262020" })).toBeNull();
    expect(getCalculatorPrerequisiteError("icn", { ...hawaii, issueDate: "08262020" })).toBeNull();
  });

  it("requires a valid birth date for Connecticut DL calculation", () => {
    const connecticut = { ...DEFAULT_AAMVA_DATA, stateCode: "CT", dateOfBirth: "" };
    expect(getCalculatorPrerequisiteError("dlNumber", connecticut)).toBe("DL number calculation error. Incorrect birth date!");
    expect(getCalculatorPrerequisiteError("dlNumber", { ...connecticut, dateOfBirth: "02301970" })).toBe("DL number calculation error. Incorrect birth date!");
    expect(getCalculatorPrerequisiteError("dlNumber", { ...connecticut, dateOfBirth: "01151970" })).toBeNull();
  });

  it("requires valid issue dates for Connecticut and Delaware DD calculations", () => {
    for (const stateCode of ["CT", "DE"]) {
      expect(getCalculatorPrerequisiteError("dd", { ...DEFAULT_AAMVA_DATA, stateCode, issueDate: "" }))
        .toBe("DD calculation error. Incorrect issue date!");
      expect(getCalculatorPrerequisiteError("dd", { ...DEFAULT_AAMVA_DATA, stateCode, issueDate: "08262020" })).toBeNull();
    }
  });

  it("requires a DL number for Connecticut ICN calculation", () => {
    expect(getCalculatorPrerequisiteError("icn", {
      ...DEFAULT_AAMVA_DATA,
      stateCode: "CT",
      licenseNumber: "",
    })).toBe("ICN calculation error. Incorrect DL Number!");
  });

  it("reports missing or invalid issue dates before calculating DD", () => {
    const newJersey = { ...DEFAULT_AAMVA_DATA, stateCode: "NJ", issueDate: "", option1: "" };
    expect(getCalculatorPrerequisiteError("dd", newJersey)).toBe("DD calculation error. Incorrect issue date!");
    expect(getCalculatorPrerequisiteError("dd", { ...newJersey, issueDate: "02302020" })).toBe("DD calculation error. Incorrect issue date!");
    expect(getCalculatorPrerequisiteError("dd", { ...newJersey, issueDate: "08262020" })).toBeNull();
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
