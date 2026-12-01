import { EVALUATIONS, type Evaluation, unitTotalScore } from "./evaluation";

export type User = {
  employeeId: string;
  name: string;
  unit: string;
  block: Evaluation["block"];
};

/** Người được đánh giá: lãnh đạo cao nhất của cơ quan/đơn vị người tạo phiếu. */
// ponytail: danh bạ mẫu chưa có chức vụ, coi người đầu tiên của đơn vị là lãnh đạo cao nhất; thay bằng trường lãnh đạo từ API tổ chức khi tích hợp.
export function unitLeaders(users: User[], currentUser: User): User[] {
  return [users.find((user) => user.unit === currentUser.unit) ?? currentUser];
}

// shortcut: danh bạ và phiên đăng nhập mẫu, thay bằng API người dùng và phiên QLTT khi tích hợp.
export const USERS: User[] = EVALUATIONS.map((e) => ({
  employeeId: e.employeeId!, name: e.owner, unit: e.unit, block: e.block,
}));
export const CURRENT_USER = USERS.find((user) => user.employeeId === EVALUATIONS.find((e) => e.step === "self")?.employeeId)!;

export function canSubmitEvaluation(e: Evaluation, user: User): boolean {
  return e.employeeId === user.employeeId || e.unit === user.unit;
}
// Phiếu Văn phòng gửi điều chỉnh về CQ/CQĐV: người thực hiện được chỉnh sửa dù không cùng đơn vị với người xem.
export function canActOnSelf(e: Evaluation, user: User): boolean {
  return canSubmitEvaluation(e, user) || e.officeReturnPending === true;
}
export function validateSelfSubmission(e: Evaluation): string | null {
  const total = e.criteria.reduce((sum, c) => sum + c.weight, 0);
  const key = e.criteria.filter((c) => c.group === "A").reduce((sum, c) => sum + c.weight, 0);
  if (!e.criteria.length || Math.abs(total - 1) > 0.00001 || (e.block !== "Khối Đơn vị" && Math.abs(key - 0.2) > 0.00001))
    return e.block === "Khối Đơn vị" ? "Tỷ trọng phải đủ 100%." : "Tỷ trọng phải đủ 100%: nhiệm vụ trọng tâm 20%, các nhóm còn lại 80%.";
  const kpiCriteria = e.criteria.filter((c) => c.unitSection !== "F");
  if (kpiCriteria.some((c) => !c.result.trim() || !Number.isInteger(c.self) || c.self < 1 || c.self > 5))
    return "Nhập đủ kết quả và điểm tự đánh giá 1–5 cho từng nhiệm vụ.";
  const bonusCriteria = e.criteria.filter((c) => c.unitSection === "F");
  if (e.block === "Khối Đơn vị" && bonusCriteria.some((c) => !Number.isFinite(c.self) || c.self < 0 || c.self > 5 || Math.round(c.self * 100) !== c.self * 100 || (c.self > 0 && !c.result.trim())))
    return "Điểm cộng phải từ 0 đến 5, tối đa 2 số thập phân và cần nhập giải trình khi điểm cộng lớn hơn 0.";
  if (e.block === "Khối Đơn vị" && unitTotalScore(e.criteria) > 5)
    return "Tổng điểm KPI cộng điểm cộng không được vượt quá 5.";
  return null;
}

export function personalMetadata(employeeId: string) {
  const e = EVALUATIONS.find((e) => e.employeeId === employeeId);
  return {
    ...(e?.jobTitle ? { jobTitle: e.jobTitle } : {}),
    ...(e?.location ? { location: e.location } : {}),
    ...(e?.assignmentRef ? { assignmentRef: e.assignmentRef } : {}),
  };
}
