import { describe, expect, it } from "vitest";
import { fuelLabel } from "@/lib/fuelLabel";
import { normaliseFuel } from "../../supabase/functions/_shared/vehicle-text";

describe("fuelLabel (display only)", () => {
  it("shows electric cars as EV whatever the source spelling", () => {
    for (const raw of ["ELECTRICITY", "Electricity", "ELECTRIC", "Electric", " electric "]) expect(fuelLabel(raw)).toBe("EV");
  });
  it("keeps other fuels, tidied", () => {
    expect(fuelLabel("PETROL")).toBe("Petrol");
    expect(fuelLabel("HEAVY OIL")).toBe("Diesel");
    expect(fuelLabel("DIESEL")).toBe("Diesel");
    expect(fuelLabel("HYBRID ELECTRIC")).toBe("Hybrid");
    expect(fuelLabel("PETROL/ELECTRIC")).toBe("Hybrid");
  });
  it("returns undefined for missing values", () => {
    expect(fuelLabel(undefined)).toBeUndefined();
    expect(fuelLabel(null)).toBeUndefined();
    expect(fuelLabel("  ")).toBeUndefined();
  });
  it("does not change the shared normaliser the engine and lookup use", () => {
    expect(normaliseFuel("ELECTRICITY")).toBe("Electric");
  });
});
