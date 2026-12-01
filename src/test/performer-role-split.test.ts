import { canonicalRole, isPerformerRole, ROLES, selfEditable, visibleBlockForRole, visibleStagesForRole } from "@/lib/evaluation";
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
