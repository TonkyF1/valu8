// Valu8 Trade — one-page buyer PDF: what a trader hands a retail buyer. Same look as the Premium Report PDF
// (night header band, Valu8 wordmark, paper page). Shows market figures only: never the trade/part-ex figure,
// which is the trader's own buying price.
import type { TradeResult } from "@/lib/trade/api";
import { fitFontSize } from "@/lib/pdfPremium";
import { fuelLabel } from "@/lib/fuelLabel";
import { drawPlate, loadPlateFont, registerPlateFont } from "@/lib/trade/platePdf";

type RGB = [number, number, number];
const INK: RGB = [17, 17, 17], NIGHT: RGB = [11, 11, 11], PAPER: RGB = [250, 249, 247], MUTED: RGB = [96, 96, 96], LINE: RGB = [226, 224, 220], TEAL: RGB = [0, 214, 200];
const gbp = (n?: number | null) => (typeof n === "number" && isFinite(n) && n > 0 ? "£" + Math.round(n).toLocaleString("en-GB") : "-");
const fmtReg = (r: string) => { const s = r.replace(/\s+/g, "").toUpperCase(); return /^[A-Z]{2}\d{2}[A-Z]{3}$/.test(s) ? s.slice(0, 4) + " " + s.slice(4) : s; };

export interface BuyerSheet { title: string; reg: string; facts: string; headline: string; range: string; retail: string; asking: string | null; askingNote: string | null; date: string }

/** The words on the sheet (tested): market value, range and dealer retail; the asking price if given. */
export function buyerSheet(r: TradeResult, asking?: number | null, now = new Date()): BuyerSheet {
  const title = [r.year, r.make, r.model].filter(Boolean).join(" ").replace(/\s+/g, " ").trim() || fmtReg(r.registration);
  const facts = [r.mileage ? r.mileage.toLocaleString("en-GB") + " miles" : null, fuelLabel(r.fuelType) ?? null].filter(Boolean).join(" · ");
  const range = r.privateLow && r.privateHigh && r.privateLow < r.privateHigh ? gbp(r.privateLow) + " to " + gbp(r.privateHigh) : gbp(r.privateSale);
  const ask = Number(asking) > 0 ? Math.round(Number(asking)) : null;
  let askingNote: string | null = null;
  if (ask && r.dealerRetail && r.dealerRetail > 0) {
    const d = r.dealerRetail - ask;
    askingNote = d > 0 ? gbp(d) + " under the typical dealer price for this car" : d < 0 ? "Within the range dealers ask for cars like this" : "In line with the typical dealer price";
  }
  return {
    title, reg: fmtReg(r.registration), facts, headline: gbp(r.privateSale), range, retail: gbp(r.dealerRetail),
    asking: ask ? gbp(ask) : null, askingNote, date: now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
  };
}

export function buyerPdfFilename(r: TradeResult): string {
  return ("valu8-" + r.registration + "-" + [r.make, r.model].filter(Boolean).join("-")).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/-$/, "") + ".pdf";
}

export async function downloadBuyerPdf(r: TradeResult, asking?: number | null): Promise<void> {
  const s = buyerSheet(r, asking);
  const [{ default: JsPDF }, plateB64] = await Promise.all([import("jspdf"), loadPlateFont()]);
  const doc = new JsPDF({ unit: "pt", format: "a4" });
  const plateFont = registerPlateFont(doc, plateB64);
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), m = 48, cw = W - 2 * m;
  const font = (style: "normal" | "bold", size: number, c: RGB = INK) => { doc.setFont("helvetica", style); doc.setFontSize(size); doc.setTextColor(...c); };

  doc.setFillColor(...PAPER); doc.rect(0, 0, W, H, "F");
  doc.setFillColor(...NIGHT); doc.rect(0, 0, W, 64, "F");
  font("bold", 20, [255, 255, 255]); doc.text("Valu", m, 40);
  doc.setTextColor(...TEAL); doc.setFont("helvetica", "bolditalic"); doc.text("8", m + doc.getTextWidth("Valu"), 40);
  font("bold", 8, TEAL); doc.text("VALUATION", W - m, 30, { align: "right" });
  font("normal", 8, [200, 200, 200]); doc.text("Valued " + s.date, W - m, 44, { align: "right" });

  let y = 116;
  const plateH = 32, plateW = (520 / 111) * plateH;
  doc.setFont("helvetica", "bold"); doc.setTextColor(...INK); fitFontSize(doc, s.title, cw - plateW - 20, 24, 14); doc.text(s.title, m, y);
  drawPlate(doc, s.reg, W - m - plateW, y - 24, plateH, plateFont);
  if (s.facts) { font("normal", 10, MUTED); doc.text(s.facts, m, y + 20); }
  y += 50;

  doc.setFillColor(...NIGHT); doc.roundedRect(m, y, cw, 170, 12, 12, "F");
  font("bold", 8.5, [190, 190, 190]); doc.text("MARKET VALUE · PRIVATE SALE", m + 26, y + 32);
  doc.setFont("helvetica", "normal"); doc.setTextColor(255, 255, 255); fitFontSize(doc, s.headline, cw - 52, 56, 24); doc.text(s.headline, m + 26, y + 92);
  font("normal", 10.5, [200, 200, 200]); doc.text("Likely range " + s.range, m + 26, y + 120);
  font("normal", 10.5, [200, 200, 200]); doc.text("Similar cars at dealers: " + s.retail, m + 26, y + 142);
  y += 198;

  if (s.asking) {
    doc.setFillColor(224, 250, 247); doc.setDrawColor(...TEAL); doc.setLineWidth(0.8); doc.roundedRect(m, y, cw, 74, 10, 10, "FD");
    font("bold", 8, [0, 120, 112]); doc.text("ASKING PRICE", m + 20, y + 24);
    font("bold", 24); doc.text(s.asking, m + 20, y + 54);
    if (s.askingNote) { font("normal", 10, INK); doc.text(s.askingNote, W - m - 20, y + 54, { align: "right" }); }
    y += 100;
  }

  font("bold", 8, MUTED); doc.text("HOW THIS WAS WORKED OUT", m, y); doc.setDrawColor(...LINE); doc.setLineWidth(0.6); doc.line(m, y + 6, W - m, y + 6);
  y += 24;
  const para = (t: string) => { font("normal", 10, INK); const l = doc.splitTextToSize(t, cw); doc.text(l, m, y); y += l.length * 14 + 8; };
  para("Valu8 compares this car with UK adverts for the same make and model, then adjusts for its age and mileage. The mileage used is shown above.");
  para("Dealer prices are typical asking prices for similar cars on forecourts, which include preparation and a warranty. Private-sale values are usually lower.");
  para("This is an independent estimate, not a guarantee of price, condition or history. Check the car's MOT history and do a full history check before you buy.");

  font("normal", 8.5, MUTED); doc.text("Valued by Valu8 · valu8.uk · Independent UK car valuations · hello@valu8.uk", W / 2, H - 36, { align: "center" });
  doc.save(buyerPdfFilename(r));
}
