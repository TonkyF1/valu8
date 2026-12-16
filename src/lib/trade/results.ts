import type { TradeResult } from "@/lib/trade/api";
import { toCsv } from "../../../supabase/functions/_shared/tradePlan";

/** CSV export of a results table: every figure, plus whether the mileage was given or taken from the last MOT. */
export function resultsCsv(rows: TradeResult[]): string {
  return toCsv(
    ["registration", "year", "make", "model", "mileage", "mileage_source", "private_sale", "private_low", "private_high", "dealer_retail", "trade_part_ex", "status"],
    rows.map((r) => [r.registration, r.year ?? "", r.make ?? "", r.model ?? "", r.mileage ?? "", r.mileageSource === "mot" ? "last MOT" : r.mileageSource ?? "", r.privateSale ?? "", r.privateLow ?? "", r.privateHigh ?? "", r.dealerRetail ?? "", r.tradeValue ?? "", r.state === "done" ? "priced" : r.error ?? r.state]),
  );
}

