import { describe, expect, it } from "vitest";
import { EVALUATIONS, type Evaluation } from "@/lib/evaluation";
import { officeSubmissionSummary } from "@/lib/office-filter";

const base = EVALUATIONS[0];
if (!base) throw new Error("Expected a sample evaluation");
const records: Evaluation[] = [
  { ...base, id: "self", period: "Quý III/2026", block: "Khối Cơ quan", unit: "Văn phòng", step: "self" },
  { ...base, id: "office", period: "Quý III/2026", block: "Khối Cơ quan", unit: "Văn phòng", step: "office" },
  { ...base, id: "cqtt", period: "Quý III/2026", block: "Khối Đơn vị", unit: "Đơn vị A", step: "cqtt" },
  { ...base, id: "done", period: "Quý III/2026", block: "Khối Đơn vị", unit: "Đơn vị A", step: "done" },
  { ...base, id: "previous", period: "Quý II/2026", block: "Khối Cơ quan", unit: "Văn phòng", step: "office" },
];

describe("Office self-evaluation submission coverage", () => {
  it("counts submitted evaluations at office and subsequent stages over all required evaluations", () => {
    expect(officeSubmissionSummary(records, "Quý III/2026", "all")).toEqual({ submitted: 3, total: 4 });
  });
  it("scopes the totals to the selected period and block", () => {
    expect(officeSubmissionSummary(records, "Quý III/2026", "Khối Cơ quan")).toEqual({ submitted: 1, total: 2 });
    expect(officeSubmissionSummary(records, "Quý III/2026", "Khối Đơn vị")).toEqual({ submitted: 2, total: 2 });
    expect(officeSubmissionSummary(records, "Quý II/2026", "all")).toEqual({ submitted: 1, total: 1 });
  });
  it("scopes to a selected performing unit", () => {
    expect(officeSubmissionSummary(records, "Quý III/2026", "all", "Văn phòng")).toEqual({ submitted: 1, total: 2 });
  });
  it("returns zero counts for an empty scope", () => {
    expect(officeSubmissionSummary(records, "Quý I/2026", "all")).toEqual({ submitted: 0, total: 0 });
  });
});