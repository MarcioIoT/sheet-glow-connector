import { describe, expect, it } from "vitest";
import { hideNav, moveNav, normalizeNav, showNav, visibleNav } from "@/lib/nav-prefs";

const KEYS = ["painel", "lancamentos", "metas"];

describe("nav prefs", () => {
  it("moves an item past its visible neighbour, skipping hidden ones", () => {
    const p = hideNav(normalizeNav(null, KEYS), "lancamentos");
    expect(visibleNav(moveNav(p, "painel", 1))).toEqual(["metas", "painel"]);
    expect(moveNav(p, "painel", -1)).toBe(p);
  });

  it("hides and shows items but never hides the last visible one", () => {
    let p = normalizeNav(null, KEYS);
    p = hideNav(hideNav(p, "painel"), "metas");
    expect(visibleNav(p)).toEqual(["lancamentos"]);
    expect(hideNav(p, "lancamentos")).toBe(p);
    expect(visibleNav(showNav(p, "painel"))).toEqual(["painel", "lancamentos"]);
  });

  it("repairs saved prefs with unknown or missing items", () => {
    expect(normalizeNav({ order: ["metas", "x"], hidden: ["x"] }, KEYS)).toEqual({ order: ["metas", "painel", "lancamentos"], hidden: [] });
    expect(normalizeNav({ order: KEYS, hidden: KEYS }, KEYS).hidden).toEqual([]);
  });
});
