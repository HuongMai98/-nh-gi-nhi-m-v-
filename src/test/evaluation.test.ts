import { describe, expect, it } from "vitest";
import { ASSIGNING_UNIT, EVALUATIONS, canSelfEvaluate, rating, totalScore, type Criterion } from "@/lib/evaluation";

const c = (weight: number, self: number, manager: number) => ({ weight, self, manager }) as Criterion;

describe("evaluation scoring", () => {
  it("assigns work from Tập đoàn Công nghệ - Viễn thông Quân đội", () => {
    expect(ASSIGNING_UNIT).toEqual({ name: "Tập đoàn Công nghệ - Viễn thông Quân đội", label: "Tập đoàn" });
  });
  it("allows the work performer to evaluate their own work only", () => {
    const evaluation = EVALUATIONS[0];
    if (!evaluation) throw new Error("Missing evaluation fixture");
    expect(canSelfEvaluate(evaluation, "Đinh Ngọc Tuấn")).toBe(true);
    expect(canSelfEvaluate(evaluation, "Nguyễn Thu Hà")).toBe(false);
  });
  it("total = Σ weight × score (Excel sample 4.65)", () => {
    const rows = [c(0.15, 5, 5), c(0.15, 5, 4), c(0.1, 4, 5), c(0.1, 4, 5), c(0.1, 3, 5), c(0.1, 3, 5), c(0.1, 4, 5), c(0.1, 3, 4), c(0.1, 4, 4)];
    expect(totalScore(rows, "manager")).toBe(4.65);
    expect(totalScore(rows, "self")).toBe(4);
  });
  it("4.65 is rated Vượt xa yêu cầu", () => {
    expect(rating(4.65).label).toBe("Vượt xa yêu cầu");
  });
});
