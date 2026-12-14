import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { MAKE_PAGES } from "@/data/makePages";
import { getAnyRouteMeta } from "@/data/allRoutes";
import { makePageBodyHtml } from "@/data/valuePages";

vi.mock("@/components/Layout", () => ({ Header: () => null, TestModeBanner: () => null }));
vi.mock("@/components/Footer", () => ({ Footer: () => null }));
import ModelValue from "@/pages/ModelValue";

const norm = (s: string) => s.replace(/\s+/g, "");
const textOf = (html: string) => norm(new DOMParser().parseFromString(html, "text/html").body.textContent ?? "");

describe("make page React render matches the prerendered HTML", () => {
  for (const p of MAKE_PAGES) {
    it(p.path, () => {
      const { container, unmount } = render(<MemoryRouter initialEntries={[p.path]}><Routes><Route path="/value/:slug" element={<ModelValue />} /></Routes></MemoryRouter>);
      expect(container.querySelector("h1")?.textContent).toContain(`${p.make} value`);
      expect(document.title).toBe(getAnyRouteMeta(p.path).title);
      const hrefs = [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"));
      for (const v of p.models) expect(hrefs, v.slug).toContain(`/value/${v.slug}`);
      expect(textOf(container.textContent ?? "")).toBe(textOf(makePageBodyHtml(p)));
      unmount();
    });
  }
});
