import "@/styles/tradePlate.css";

/** "AB12CDE" -> "AB12 CDE". Other formats (dateless, prefix, Q plates) are returned unchanged. */
export function formatReg(reg: string): string {
  const s = reg.replace(/\s+/g, "").toUpperCase();
  return /^[A-Z]{2}\d{2}[A-Z]{3}$/.test(s) ? s.slice(0, 4) + " " + s.slice(4) : s;
}

interface Props { reg: string; size?: "sm" | "md" | "lg"; band?: boolean; tone?: "rear" | "front"; className?: string }

/**
 * Valu8 Trade number plate: real UK proportions, Charles Wright style characters, rear-plate yellow
 * (or front white), keyline border and an optional UK side band. Selectable text reads "AB12 CDE".
 */
export function RegPlate({ reg, size = "sm", band, tone = "rear", className }: Props) {
  const text = formatReg(reg);
  const sp = text.indexOf(" ");
  const withBand = band ?? size !== "sm";
  const cls = ["v8-plate", "v8-plate--" + size, withBand ? "v8-plate--band" : "", tone === "front" ? "v8-plate--white" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <span className={cls} title={text} data-testid="reg-plate">
      {withBand ? <span className="v8-plate__band" aria-hidden="true"><img src="/uk-flag.svg" alt="" width={32} height={16} /><b>UK</b></span> : null}
      <span className="v8-plate__chars">
        {sp > 0 ? <>{text.slice(0, sp)}<span className="v8-plate__gap"> </span>{text.slice(sp + 1)}</> : text}
      </span>
    </span>
  );
}
