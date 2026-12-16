import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

let mockUser: unknown = null;
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));

import { Header } from "@/components/Layout";

function renderHeader() {
  return render(<MemoryRouter initialEntries={["/pricing"]}><Header /></MemoryRouter>);
}

describe("Trade link in the site menu", () => {
  it("shows Trade in the desktop header for visitors, pointing at /trade", () => {
    mockUser = null;
    renderHeader();
    const nav = screen.getByRole("navigation", { name: "Main" });
    const link = within(nav).getByRole("link", { name: "Trade" });
    expect(link.getAttribute("href")).toBe("/trade");
    // last in the row, and wide-only so tablets don't crowd
    const links = within(nav).getAllByRole("link");
    expect(links[links.length - 1]).toBe(link);
    expect(link.className).toContain("hidden lg:inline-flex");
  });

  it("shows Trade in the desktop header for signed-in users", () => {
    mockUser = { id: "u1", email: "a@b.c" };
    renderHeader();
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Trade" }).getAttribute("href")).toBe("/trade");
  });

  it.each([[null], [{ id: "u1", email: "a@b.c" }]])("shows Trade once in the mobile menu (user=%o)", async (u) => {
    mockUser = u;
    renderHeader();
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const nav = await screen.findByRole("navigation", { name: "Mobile" });
    const trade = within(nav).getAllByRole("link", { name: /Trade/ });
    expect(trade).toHaveLength(1);
    expect(trade[0].getAttribute("href")).toBe("/trade");
  });
});
