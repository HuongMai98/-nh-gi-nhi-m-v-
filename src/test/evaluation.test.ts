import { describe, expect, it } from "vitest";
import { rating, totalScore, type Criterion } from "@/lib/evaluation";

const c = (weight: number, self: number, manager: number) => ({ weight, self, manager }) as Criterion;

describe("evaluation scoring", () => {
  it("total = Σ weight × score (Excel sample 4.65)", () => {
    const rows = [c(0.15, 5, 5), c(0.15, 5, 4), c(0.1, 4, 5), c(0.1, 4, 5), c(0.1, 3, 5), c(0.1, 3, 5), c(0.1, 4, 5), c(0.1, 3, 4), c(0.1, 4, 4)];
    expect(totalScore(rows, "manager")).toBe(4.65);
    expect(totalScore(rows, "self")).toBe(4.1);
  });
  it("4.65 is rated Vượt xa yêu cầu", () => {
    expect(rating(4.65).label).toBe("Vượt xa yêu cầu");
  });
});
