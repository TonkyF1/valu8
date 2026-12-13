import { reportPriceRange } from "../../../supabase/functions/_shared/cheapRange";

export interface McpValuationRow {
  id: string;
  make: string;
  model: string;
  year: number;
  mileage: number;
  registration: string | null;
  mot_expiry: string | null;
  private_value: number | null;
  condition_score: number | null;
  created_at: string;
  report: Record<string, any>;
}

const finiteNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const positiveNumber = (value: unknown): number | null => {
  const number = finiteNumber(value);
  return number !== null && number > 0 ? number : null;
};

const text = (value: unknown): string | null => typeof value === "string" && value ? value : null;

export function toValuationListItem(row: McpValuationRow) {
  const report = row.report && typeof row.report === "object" ? row.report : {};
  const estimatedValue = positiveNumber(row.private_value) ?? positiveNumber(report.values?.privateSale);
  const range = reportPriceRange(report, estimatedValue);
  return {
    id: row.id,
    vehicle: { year: row.year, make: row.make, model: row.model },
    registration: row.registration,
    mileageMiles: row.mileage,
    createdAt: row.created_at,
    privateSale: {
      estimatedValueGbp: estimatedValue,
      rangeGbp: range ? { low: range.low, high: range.high } : null,
      valuationUnavailable: report.valuationUnavailable === true,
    },
    motExpiry: row.mot_expiry,
    reportUrl: `https://valu8.uk/valuation/${row.id}`,
  };
}

export function toValuationDetail(row: McpValuationRow) {
  const history = Array.isArray(row.report?.motHistory) ? row.report.motHistory : [];
  const latest = history[0] && typeof history[0] === "object" ? history[0] : null;
  return {
    ...toValuationListItem(row),
    conditionScore: finiteNumber(row.condition_score),
    mot: {
      expiryDate: text(latest?.expiryDate) ?? row.mot_expiry,
      recordedTests: history.length,
      latestTest: latest ? {
        date: text(latest.date),
        result: text(latest.result),
        mileageMiles: finiteNumber(latest.mileage),
        advisories: Array.isArray(latest.advisories)
          ? latest.advisories.filter((item: unknown): item is string => typeof item === "string").slice(0, 20)
          : [],
      } : null,
    },
  };
}
