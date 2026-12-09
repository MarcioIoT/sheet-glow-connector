import { describe, expect, it } from "vitest";
import { isDue, msUntilNext, type ReminderPrefs } from "@/lib/reminder";

const p: ReminderPrefs = { enabled: true, time: "21:30", lastShown: null };
describe("lembrete diário", () => {
  it("dispara depois das 21h30 se ainda não avisou hoje", () => {
    expect(isDue(new Date(2026, 11, 9, 21, 31), p)).toBe(true);
    expect(isDue(new Date(2026, 11, 9, 21, 29), p)).toBe(false);
    expect(isDue(new Date(2026, 11, 9, 22, 0), { ...p, lastShown: "2026-12-09" })).toBe(false);
    expect(isDue(new Date(2026, 11, 9, 22, 0), { ...p, enabled: false })).toBe(false);
  });
  it("agenda o próximo para hoje ou amanhã", () => {
    expect(msUntilNext(new Date(2026, 11, 9, 21, 0), p)).toBe(30 * 60 * 1000);
    expect(msUntilNext(new Date(2026, 11, 9, 21, 30), { ...p, lastShown: "2026-12-09" })).toBe(24 * 3600 * 1000);
  });
});
