/**
 * "What is this price based on?" for the free result, read only from the report the engine already returned:
 * the comparable-advert count, the number of DVSA MOT tests and the stored confidence level. Nothing is invented:
 * a missing figure is simply left out.
 */
import { confidenceTier, type ConfidenceTier } from "@/components/report/ConfidenceCard";

export interface ResultEvidence {
  adverts: number | null;
  motTests: number | null;
  confidence: ConfidenceTier | null;
}

const num = (n: unknown): number | null => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.round(n) : null);

export function evidenceFromReport(report: any): ResultEvidence {
  if (!report || typeof report !== "object") return { adverts: null, motTests: null, confidence: null };
  let adverts = num(report.marketSampleSize) ?? num(report.marketBaseline?.sampleSize);
  if (!adverts && Array.isArray(report.expertInsight?.sources)) {
    // Valu8's own comparable adverts: only stated in the server's "Data used" line.
    for (const s of report.expertInsight.sources as unknown[]) {
      const m = typeof s === "string" ? s.match(/^Priced from ([\d,]+) comparable UK adverts/) : null;
      if (m) { adverts = num(Number(m[1].replace(/,/g, ""))); break; }
    }
  }
  const motTests = Array.isArray(report.motHistory) && report.motHistory.length > 0 ? report.motHistory.length : null;
  // Same rule as the free report: the stored level is only trusted from the v2.2 engine.
  const confidence = report.engineVersion === "v2.2-ledger" ? confidenceTier(report.marketConfidence) : null;
  return { adverts, motTests, confidence };
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

export function evidenceChips(e: ResultEvidence | null): { key: string; text: string; tone?: "low" | "mid" }[] {
  if (!e) return [];
  const out: { key: string; text: string; tone?: "low" | "mid" }[] = [];
  if (e.adverts) out.push({ key: "adverts", text: plural(e.adverts, "UK advert", "UK adverts") });
  if (e.motTests) out.push({ key: "mot", text: plural(e.motTests, "DVSA MOT test", "DVSA MOT tests") });
  if (e.confidence) out.push({ key: "conf", text: `${e.confidence === "Very Low" ? "Very low" : e.confidence} confidence`, tone: e.confidence === "High" ? undefined : e.confidence === "Medium" ? "mid" : "low" });
  return out;
}

export const isLowConfidence = (e: ResultEvidence | null) => e?.confidence === "Low" || e?.confidence === "Very Low";
