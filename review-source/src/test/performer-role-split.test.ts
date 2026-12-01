import { canonicalRole, isPerformerRole, ROLES, recipientSubmissionSummary, selfEditable, visibleBlockForRole, visibleStagesForRole, type Evaluation } from "@/lib/evaluation";
import { describe, expect, it } from "vitest";

describe("tách vai trò CQ và CQĐV", () => {
  it("coi CQ và CQĐV là hai lựa chọn hiển thị của vai trò người thực hiện", () => {
    expect(isPerformerRole("cq")).toBe(true);
    expect(isPerformerRole("cqdv")).toBe(true);
    expect(canonicalRole("cq")).toBe("performer");
    expect(canonicalRole("cqdv")).toBe("performer");
    expect(ROLES.cq).toBe("CQ");
    expect(ROLES.cqdv).toBe("CQĐV");
    expect(visibleBlockForRole("cqdv")).toBe("Khối Đơn vị");
    expect(visibleBlockForRole("cq")).toBe("Khối Cơ quan");
    expect(visibleBlockForRole("strategy")).toBe("Khối Đơn vị");
    expect(visibleBlockForRole("support_office")).toBe("Khối Cơ quan");
    expect(visibleStagesForRole("cqdv")).toEqual(["self", "office", "ceo"]);
    expect(selfEditable({ step: "self" } as never, "cqdv")).toBe(true);
  });
});

describe("tiến độ gửi phiếu tới vai trò nhận", () => {
  const base = (id: string, block: Evaluation["block"], step: Evaluation["step"]): Evaluation => ({
    id,
    unit: "Đơn vị mẫu",
    block,
    period: "Quý III/2026",
    owner: id,
    step,
    deadline: "01/12/2026",
    updated: "01/12/2026",
    criteria: [],
  });

  it("đếm tổng, đã gửi và còn lại cho Ban Chiến lược", () => {
    const result = recipientSubmissionSummary([
      base("u-self", "Khối Đơn vị", "self"),
      base("u-office", "Khối Đơn vị", "office"),
      base("u-cqtt", "Khối Đơn vị", "council"),
      base("a-office", "Khối Cơ quan", "office"),
    ], "Quý III/2026", "strategy");

    expect(result).toEqual({ total: 3, sent: 2, remaining: 1 });
  });

  it("đếm tổng, đã gửi và còn lại cho Tổ giúp việc", () => {
    const result = recipientSubmissionSummary([
      base("a-office", "Khối Cơ quan", "office"),
      base("a-support", "Khối Cơ quan", "support"),
      base("a-cqtt", "Khối Cơ quan", "council"),
      base("u-support", "Khối Đơn vị", "support"),
    ], "Quý III/2026", "support_office");

    expect(result).toEqual({ total: 3, sent: 2, remaining: 1 });
  });
});
