import { describe, expect, it } from "vitest";
import { challenge52Total, emergencyTarget, fireNumber, monthsToGoal } from "../lib/finance";

describe("métodos", () => {
  it("reserva = 6x custo essencial", () => expect(emergencyTarget(2000)).toBe(12000));
  it("regra dos 4% = gasto anual × 25", () => expect(fireNumber(1000)).toBe(300000));
  it("52 semanas soma semana × base", () => expect(challenge52Total([1, 2, 3], 10)).toBe(60));
  it("sem juros, 1200 de meta a 100/mês leva 12 meses", () => expect(monthsToGoal(1200, 0, 100, 0)).toBe(12));
});
