import { describe, it, expect } from "vitest";
import { encodeAAMVA } from "@/lib/aamvaEncoder";
import type { AamvaEncodeInput } from "@/lib/aamva/builders";

const base: AamvaEncodeInput = {
  stateCode: "CA",
  firstName: "EMILY",
  middleName: "",
  lastName: "GAWEY",
  firstMiddleName: "EMILY",
  nameSuffix: "NONE",
  streetAddress: "123 MAIN ST",
  city: "LOS ANGELES",
  postalCode: "900010000",
  dateOfBirth: "01151970",
  gender: "2",
  eyeColor: "BRO",
  hairColor: "BRO",
  height: "69",
  weight: "169",
  race: "",
  licenseNumber: "D1234567",
  dlClass: "C",
  issueDate: "08262021",
  expirationDate: "01152026",
  documentDiscriminator: "39JVRM7512",
  inventoryControlNumber: "A8F9G2H1J3K",
  restrictions: "NONE",
  endorsement: "NONE",
  donor: "N",
  revisionDate: "08292017",
};

const IIN = "636014";

describe("DDA compliance type", () => {
  it("encodes DDA=F when compliance type F is selected", () => {
    const encoded = encodeAAMVA({ ...base, complianceType: "F" }, IIN, "09", "01");
    expect(encoded).toContain("DDAF");
  });

  it("defaults to DDA=F when no compliance type is given", () => {
    expect(encodeAAMVA(base, IIN, "09", "01")).toContain("DDAF");
  });

  it("falls back to DDA=F for an unknown compliance type", () => {
    expect(encodeAAMVA({ ...base, complianceType: "Z" }, IIN, "09", "01")).toContain("DDAF");
  });

  it("encodes a non-compliant type when explicitly selected", () => {
    expect(encodeAAMVA({ ...base, complianceType: "A" }, IIN, "09", "01")).toContain("DDAA");
  });

  it("preserves the Alaska DD space in the encoded payload", () => {
    const encoded = encodeAAMVA(
      { ...base, stateCode: "AK", documentDiscriminator: "8475992 460200826PNV-1" },
      "636059",
      "09",
      "00",
    );

    expect(encoded).toContain("DCF8475992 460200826PNV-1");
  });

  it("preserves the Arkansas DD space in the encoded payload", () => {
    const encoded = encodeAAMVA(
      { ...base, stateCode: "AR", documentDiscriminator: "138344282 2958" },
      "636021",
      "09",
      "00",
    );

    expect(encoded).toContain("DCF138344282 2958");
  });
});

describe("Donor and veteran indicators", () => {
  it.each(["WA_2019", "WA_2025"])("preserves organ donor and omits veteran indicator for Washington %s", (revisionId) => {
    const encoded = encodeAAMVA(
      { ...base, stateCode: "WA", revisionId, donor: "N" },
      "636045",
      "09",
      revisionId === "WA_2025" ? "01" : "00",
    );

    expect(encoded).toContain("DDK0");
    expect(encoded).not.toContain("DDL");
  });

  it("encodes a selected donor status in DDK and does not emit DDL", () => {
    const encoded = encodeAAMVA({ ...base, donor: "Y" }, IIN, "09", "01");

    expect(encoded).toContain("DDK1");
    expect(encoded).not.toContain("DDL");
  });
});

describe("New Jersey jurisdiction-specific fields", () => {
  it("encodes Option 2 and Option 3 as ZVA and ZVB after standard fields", () => {
    const encoded = encodeAAMVA({
      ...base,
      stateCode: "NJ",
      option2: "REN",
      option3: "24.00",
    }, "636036", "04", "02");

    expect(encoded.indexOf("ZVAREN")).toBeGreaterThan(encoded.indexOf("DDK0"));
    expect(encoded.indexOf("ZVB24.00")).toBeGreaterThan(encoded.indexOf("ZVAREN"));
  });

  it("uses the New Jersey defaults when option values are missing or blank", () => {
    const encoded = encodeAAMVA({
      ...base,
      stateCode: "NJ",
      option2: "",
      option3: "",
    }, "636036", "04", "02");

    expect(encoded).toContain("ZVAREN");
    expect(encoded).toContain("ZVB24.00");
  });

  it("does not encode the New Jersey fields for other states", () => {
    const encoded = encodeAAMVA({ ...base, option2: "REN", option3: "24.00" }, IIN, "09", "01");

    expect(encoded).not.toContain("ZVAREN");
    expect(encoded).not.toContain("ZVB24.00");
  });
});

describe("North Carolina hair-color field", () => {
  it("encodes the standard hair-color value as DAZ", () => {
    const encoded = encodeAAMVA({ ...base, stateCode: "NC", hairColor: "BLK" }, "636004", "08", "00");

    expect(encoded).toContain("DAZBLK");
  });
});

describe("Colorado race and ICN fields", () => {
  it("encodes a selected race and omits DCK when the Colorado format has no ICN", () => {
    const encoded = encodeAAMVA({
      ...base,
      stateCode: "CO",
      revisionId: "CO_2022",
      race: "W",
      inventoryControlNumber: "",
    }, "636020", "10", "01");

    expect(encoded).toContain("DAYW");
    expect(encoded).not.toContain("DCK");
  });
});
