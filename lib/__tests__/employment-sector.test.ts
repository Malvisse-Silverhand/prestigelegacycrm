import { describe, expect, it } from "vitest";
import { EMPLOYMENT_SECTORS, SECTOR_OTHERS, sectorLabel } from "../employment-sectors";
import { getFormFields, validateFormValues } from "../lead-form-fields";

describe("sectorLabel", () => {
  it("shows the custom name only for Others", () => {
    expect(sectorLabel("Healthcare", "ignored")).toBe("Healthcare");
    expect(sectorLabel(SECTOR_OTHERS, "Fisheries")).toBe("Others — Fisheries");
    expect(sectorLabel(SECTOR_OTHERS, "")).toBe("Others");
    expect(sectorLabel("", "x")).toBeNull();
  });
});

describe("Stage 2 employment sector", () => {
  const keys = getFormFields(2).map((f) => f.key);
  it("comes before company name", () => {
    expect(keys.indexOf("employment_sector")).toBeGreaterThan(-1);
    expect(keys.indexOf("employment_sector")).toBeLessThan(keys.indexOf("employer_name"));
  });
  it("ends with Others", () => {
    expect(EMPLOYMENT_SECTORS[EMPLOYMENT_SECTORS.length - 1]).toBe(SECTOR_OTHERS);
  });
  it("requires a sector, and a sector name only for Others", () => {
    const base = validateFormValues(2, {}, "2026-11-29");
    expect(base.employment_sector).toBeTruthy();
    expect(base.employment_sector_other).toBeUndefined();

    const others = validateFormValues(2, { employment_sector: SECTOR_OTHERS }, "2026-11-29");
    expect(others.employment_sector).toBeUndefined();
    expect(others.employment_sector_other).toBeTruthy();

    const listed = validateFormValues(2, { employment_sector: "Healthcare" }, "2026-11-29");
    expect(listed.employment_sector_other).toBeUndefined();
  });
  it("rejects a sector that is not on the list", () => {
    expect(validateFormValues(2, { employment_sector: "Astronaut" }, "2026-11-29").employment_sector).toBeTruthy();
  });
});
