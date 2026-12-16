// Valu8 Trade: the UK number plate drawn in vector for jsPDF, matching RegPlate on screen.
// Real proportions (520 x 111 mm), 79 mm characters, 11 mm spacing, 33 mm gap, keyline border and a UK band.
// Characters use UKNumberPlate (a subset TTF at /fonts/uk-number-plate.ttf, fetched only when a PDF is made);
// if it can't load, Helvetica Bold is used so the PDF still downloads.
import type { jsPDF } from "jspdf";

let fontB64: Promise<string | null> | null = null;

/** Base64 of the plate font, fetched once. Resolves null (never throws) if it can't be loaded. */
export function loadPlateFont(): Promise<string | null> {
  if (!fontB64) {
    fontB64 = (async () => {
      try {
        const res = await fetch("/fonts/uk-number-plate.ttf");
        if (!res.ok) return null;
        const u = new Uint8Array(await res.arrayBuffer());
        let s = "";
        for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
        return btoa(s);
      } catch { return null; }
    })();
  }
  return fontB64;
}

/** Registers the plate font on this document. Returns true if the characters can use it. */
export function registerPlateFont(doc: jsPDF, b64: string | null): boolean {
  if (!b64) return false;
  try {
    doc.addFileToVFS("UKNumberPlate.ttf", b64);
    doc.addFont("UKNumberPlate.ttf", "UKNumberPlate", "normal");
    return true;
  } catch { return false; }
}

function ukFlag(doc: jsPDF, x: number, y: number, w: number, h: number) {
  const k = w / 60; // flag drawn on its 60 x 30 grid
  doc.saveGraphicsState();
  doc.rect(x, y, w, h, null); doc.clip(); doc.discardPath();
  doc.setFillColor(1, 33, 105); doc.rect(x, y, w, h, "F");
  doc.setDrawColor(255, 255, 255); doc.setLineWidth(6 * k);
  doc.line(x, y, x + w, y + h); doc.line(x + w, y, x, y + h);
  doc.setDrawColor(200, 16, 46); doc.setLineWidth(2 * k);
  doc.line(x, y, x + w, y + h); doc.line(x + w, y, x, y + h);
  doc.setFillColor(255, 255, 255); doc.rect(x + 25 * k, y, 10 * k, h, "F"); doc.rect(x, y + 10 * k, w, 10 * k, "F");
  doc.setFillColor(200, 16, 46); doc.rect(x + 27 * k, y, 6 * k, h, "F"); doc.rect(x, y + 12 * k, w, 6 * k, "F");
  doc.restoreGraphicsState();
}

/** Draws a rear (yellow) UK plate with its top-left corner at (x, y) and height h (points). Returns its width. */
export function drawPlate(doc: jsPDF, reg: string, x: number, y: number, h: number, plateFont: boolean): number {
  // doc.GState is jsPDF's GState class (typed as a factory); construct it without importing jspdf statically.
  const opacity = (o: number) => new (doc.GState as unknown as new (p: { opacity: number }) => unknown)({ opacity: o });
  const mm = h / 111, w = 520 * mm, r = 11 * mm;
  // Soft contact shadow, then the plate.
  doc.saveGraphicsState();
  doc.setGState(opacity(0.1));
  doc.setFillColor(0, 0, 0); doc.roundedRect(x + 0.4, y + 1.6, w, h, r, r, "F");
  doc.setGState(opacity(0.08));
  doc.roundedRect(x - 0.4, y + 0.6, w + 0.8, h + 1.4, r, r, "F");
  doc.restoreGraphicsState();
  doc.setFillColor(247, 209, 23); doc.roundedRect(x, y, w, h, r, r, "F");
  doc.setDrawColor(150, 120, 0); doc.setLineWidth(0.25); doc.roundedRect(x, y, w, h, r, r, "S");
  // UK band (inside the keyline area, left corners rounded).
  const inset = 5 * mm, bw = 46 * mm, br = 7 * mm;
  doc.setFillColor(11, 59, 156);
  doc.roundedRect(x + inset, y + inset, bw, h - 2 * inset, br, br, "F");
  doc.rect(x + inset + bw - br, y + inset, br, h - 2 * inset, "F");
  ukFlag(doc, x + inset + (bw - 32 * mm) / 2, y + inset + 12 * mm, 32 * mm, 16 * mm);
  doc.setFont("helvetica", "bold"); doc.setFontSize(25 * mm); doc.setTextColor(255, 255, 255);
  doc.text("UK", x + inset + bw / 2, y + h - inset - 11 * mm, { align: "center" });
  // Keyline border.
  doc.setDrawColor(20, 20, 20); doc.setLineWidth(3 * mm);
  doc.roundedRect(x + inset, y + inset, w - 2 * inset, h - 2 * inset, br, br, "S");
  // Characters: 79 mm tall, centred in the space right of the band.
  const s = reg.replace(/\s+/g, "").toUpperCase();
  const parts = /^[A-Z]{2}\d{2}[A-Z]{3}$/.test(s) ? [s.slice(0, 4), s.slice(4)] : [s];
  const cs = plateFont ? -2.2 * mm : 0.6 * mm;
  if (plateFont) { doc.setFont("UKNumberPlate", "normal"); doc.setFontSize(115.5 * mm); } else { doc.setFont("helvetica", "bold"); doc.setFontSize(79 * mm / 0.72); }
  doc.setTextColor(20, 20, 20);
  const width = (t: string) => doc.getTextWidth(t) + cs * (t.length - 1);
  const gap = plateFont ? 21 * mm : 30 * mm;
  const total = parts.reduce((a, p) => a + width(p), 0) + (parts.length - 1) * gap;
  const left = x + inset + bw, right = x + w - inset;
  let cx = left + (right - left - total) / 2;
  const base = y + h / 2 + 39.5 * mm;
  for (const p of parts) { doc.text(p, cx, base, { charSpace: cs }); cx += width(p) + gap; }
  return w;
}
