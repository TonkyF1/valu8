import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { render } from "@testing-library/react";
import { RegPlate, formatReg } from "@/components/trade/RegPlate";

describe("Trade reg plate", () => {
  it("formats current-style regs with the gap and leaves others alone", () => {
    expect(formatReg("bd14yht")).toBe("BD14 YHT");
    expect(formatReg("BD14 YHT")).toBe("BD14 YHT");
    expect(formatReg("A123BCD")).toBe("A123BCD");
  });
  it("renders selectable text that reads as the reg, with the UK band only when asked", () => {
    const { container, rerender } = render(<RegPlate reg="AB12CDE" />);
    const el = container.querySelector("[data-testid=reg-plate]")!;
    expect(el.textContent).toBe("AB12 CDE");
    expect(el.querySelector(".v8-plate__band")).toBeNull();
    rerender(<RegPlate reg="AB12CDE" size="md" />);
    expect(container.querySelector(".v8-plate__band")?.textContent).toBe("UK");
  });
  it("keeps real UK plate proportions and no EU stars", () => {
    const css = readFileSync("src/styles/tradePlate.css", "utf8");
    expect(css).toContain("width:calc(var(--mm) * 520)");
    expect(css).toContain("--mm:calc(var(--h) / 111)");
    expect(css).toContain("#F7D117");
    expect(css).not.toMatch(/stars|\bEU\b/);
  });
});
