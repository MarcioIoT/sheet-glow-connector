import { describe, expect, it } from "vitest";
import { parseSheetId } from "@/lib/sheet-config";

describe("parseSheetId", () => {
  it("extrai o ID de um link do Google Planilhas", () => {
    expect(parseSheetId("https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms/edit#gid=0")).toBe("1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms");
  });
  it("aceita só o ID e recusa texto qualquer", () => {
    expect(parseSheetId(" 1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms ")).toBe("1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms");
    expect(parseSheetId("minha planilha")).toBeNull();
  });
});
