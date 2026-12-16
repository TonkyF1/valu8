import { normaliseFuel } from "../../supabase/functions/_shared/vehicle-text";

/**
 * Display-only fuel label. DVLA/DVSA send "ELECTRICITY" (lookup tidies it to "Electric"); we show "EV".
 * Other fuels get the usual tidy-up ("HEAVY OIL" -> "Diesel", "PETROL" -> "Petrol").
 * Never feed this back into pricing, VED/ULEZ or fuel matching: those keep the raw value.
 */
export function fuelLabel(raw?: string | null): string | undefined {
  const tidy = normaliseFuel(raw);
  if (!tidy) return undefined;
  return /^electric(ity)?$/i.test(tidy) ? "EV" : tidy;
}
