import { describe, expect, it } from "vitest";
import { BMI_NORMAL_MAX, bmiStatus, computeBmi, gaugePercent } from "../bmi";

describe("computeBmi", () => {
  it("kg / m², one decimal", () => {
    expect(computeBmi(170, 70)).toBe(24.2);
    expect(computeBmi("160", "75")).toBe(29.3);
  });
  it("is null until both numbers are usable", () => {
    expect(computeBmi(null, 70)).toBeNull();
    expect(computeBmi(170, "")).toBeNull();
    expect(computeBmi(0, 70)).toBeNull();
    expect(computeBmi(170, -5)).toBeNull();
    expect(computeBmi("abc", 70)).toBeNull();
  });
});

describe("bmiStatus", () => {
  it("29 is still normal, anything above is risky", () => {
    expect(BMI_NORMAL_MAX).toBe(29);
    expect(bmiStatus(29)).toBe("normal");
    expect(bmiStatus(29.0)).toBe("normal");
    expect(bmiStatus(29.1)).toBe("risky");
    expect(bmiStatus(18)).toBe("normal");
    expect(bmiStatus(40)).toBe("risky");
  });
});

describe("gaugePercent", () => {
  it("clamps to the ends of the scale", () => {
    expect(gaugePercent(1)).toBe(0);
    expect(gaugePercent(99)).toBe(100);
    expect(gaugePercent(30)).toBe(50);
  });
});
