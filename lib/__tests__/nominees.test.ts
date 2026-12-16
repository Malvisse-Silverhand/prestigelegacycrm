import { describe, expect, it } from "vitest";
import { EMPTY_NOMINEE, isBlankNominee, labelFieldError, validateNominees } from "../lead-form-fields";

const today = "2026-12-16";
const blank100 = { ...EMPTY_NOMINEE, share_percent: "100" };
const good = { name: "Ali", id_no: "900101015555", relationship: "Spouse", phone: "0123456789", share_percent: "100", date_of_birth: "" };

describe("nominees are optional", () => {
  it("accepts an empty list", () => expect(validateNominees([], today)).toEqual({}));
  it("accepts the untouched pre-filled card", () => {
    expect(isBlankNominee(blank100)).toBe(true);
    expect(validateNominees([blank100], today)).toEqual({});
  });
  it("accepts a complete nominee", () => expect(validateNominees([good], today)).toEqual({}));
  it("still validates a partly filled card", () => {
    const e = validateNominees([{ ...blank100, name: "Ali" }], today);
    expect(Object.keys(e).sort()).toEqual(["nominees.0.id_no", "nominees.0.phone", "nominees.0.relationship"]);
  });
  it("skips blank cards between filled ones and checks 100%", () => {
    expect(validateNominees([good, { ...EMPTY_NOMINEE }], today)).toEqual({});
    expect(validateNominees([{ ...good, share_percent: "50" }], today).nominees).toMatch(/100%/);
  });
  it("labels nominee errors for the summary", () => {
    expect(labelFieldError("nominees.1.name", "Name is required.")).toBe("Nominee 2: Name is required.");
    expect(labelFieldError("full_name", "x")).toBe("x");
  });
});
