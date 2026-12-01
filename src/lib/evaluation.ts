import { councilConfirmCanAdjust, councilConfirmers, stageRoles, customStageOf, handlerFor, isStageEnabled, nextNode, resolveReturn, returnTargets, stageOf, type FlowNode, type StageKey } from "./workflow.ts";
export type Step =
  | "self"
  | "office"
  /** Tổ giúp việc (Văn phòng, Cơ quan Chính trị, Tổ chức Nhân lực, Ban Chiến lược) cho ý kiến. */
  | "support"
  | "cqtt"
  | "response"
  | "cqtt_report"
  | "council"
  | "ceo"
  | "council_adjust"
  | "approved"
  | "dispatch"
  | "sign"
  | "done"
  /** Bước duyệt tùy chỉnh theo cấu hình (xem customStageId). */
  | "custom";
export type PreviewRole = "performer" | "cq" | "cqdv" | "office" | "support_office" | "politics" | "hr" | "strategy" | "support_strategy" | "cqtt" | "council" | "ceo" | "admin";
export type Ki = "A+" | "A" | "B" | "C" | "D" | "K";
export const ROLES: Record<PreviewRole, string> = {
  performer: "CQĐV/CQ",
  cq: "CQ",
  cqdv: "CQĐV",
  office: "Văn phòng thẩm định",
  support_office: "Văn phòng (Tổ giúp việc)",
  politics: "Cơ quan Chính trị",
  hr: "Tổ chức Nhân lực",
  strategy: "Ban Chiến lược",
  support_strategy: "Ban Chiến lược (Tổ giúp việc)",
  /** Vai trò CQTT cũ (rà soát rồi gửi Hội đồng) đã gộp vào "council"; ẩn khỏi ô chọn vai trò. */
  cqtt: "CQTT (rà soát cũ)",
  council: "CQTT",
  ceo: "GĐ (trình ký)",
  admin: "Quản trị hệ thống",
};
/** Hai lựa chọn CQ/CQĐV dùng chung quyền của vai trò người thực hiện. */
export const isPerformerRole = (role: PreviewRole) => role === "performer" || role === "cq" || role === "cqdv";
export const canonicalRole = (role: PreviewRole): PreviewRole => isPerformerRole(role) ? "performer" : role;
/** CQ và CQĐV chỉ được xem hồ sơ thuộc đúng khối của mình. */
export const visibleBlockForRole = (role: PreviewRole): "Khối Cơ quan" | "Khối Đơn vị" | undefined =>
  role === "cq" || ["support_office", "politics", "hr", "support_strategy"].includes(role) ? "Khối Cơ quan"
    : role === "cqdv" || role === "strategy" ? "Khối Đơn vị"
    : undefined;
/** Tiến độ các phiếu đã được chuyển tới hộp thư của vai trò nhận. */
export function recipientSubmissionSummary(
  evaluations: Evaluation[],
  period: string,
  recipient: "strategy" | "support_office",
): { total: number; sent: number; remaining: number } {
  const block = recipient === "strategy" ? "Khối Đơn vị" : "Khối Cơ quan";
  const scope = evaluations.filter((e) => e.period === period && e.block === block);
  const sent = scope.filter((e) => recipient === "strategy" ? e.step !== "self" : !["self", "office"].includes(e.step)).length;
  return { total: scope.length, sent, remaining: scope.length - sent };
}
export const visibleStagesForRole = (role: PreviewRole): Step[] | undefined =>
  role === "cqdv" ? ["self", "office", "ceo"] : undefined;
/**
 * Tổ giúp việc: Văn phòng là đại diện (tổng hợp, gửi CQTT); Cơ quan Chính trị, Tổ chức Nhân lực,
 * Ban Chiến lược cho ý kiến (không bắt buộc). Cả 4 bộ phận được gửi điều chỉnh cho CQ/CQĐV.
 */
export const SUPPORT_TEAM: { role: PreviewRole; name: string; lead?: boolean }[] = [
  { role: "support_office", name: "Văn phòng", lead: true },
  { role: "politics", name: "Cơ quan Chính trị" },
  { role: "hr", name: "Tổ chức Nhân lực" },
  { role: "support_strategy", name: "Ban Chiến lược" },
];
export const REQUIRED_SUPPORT_OPINIONS: PreviewRole[] = ["politics", "hr", "strategy"];
export const isSupportRole = (role: PreviewRole) => SUPPORT_TEAM.some((m) => m.role === role);
/** Bộ phận cho ý kiến (không gồm Văn phòng đại diện). */
export const isSupportCommenter = (role: PreviewRole) => isSupportRole(role) && role !== "support_office";
/** Vai trò tham gia bước Tổ giúp việc theo cấu hình Khối (Văn phòng (Tổ giúp việc) chủ trì). */
export const isSupportMemberOf = (block: Evaluation["block"], role: PreviewRole) => stageRoles(block, "support").includes(role) || (role === "support_strategy" && stageRoles(block, "support").includes("strategy"));
/** Bộ phận cho ý kiến ở bước Tổ giúp việc theo cấu hình Khối (trừ vai trò chủ trì). */
export const isSupportCommenterOf = (block: Evaluation["block"], role: PreviewRole) => isSupportMemberOf(block, role) && role !== "support_office";
export type SupportOpinion = { role: PreviewRole; dept: string; note: string; at: string; actorName?: string; confirmed?: boolean };
/** Chỉ Quản trị hệ thống được cấu hình luồng duyệt. */
export const canConfigureWorkflow = (role: PreviewRole) => role === "admin";
export const ASSIGNING_UNIT = {
  name: "Tập đoàn Công nghệ - Viễn thông Quân đội",
  label: "Tập đoàn",
};
export const MOCK_CURRENT_PERFORMER = "Đinh Ngọc Tuấn";
export const mockPerformerFor = (e: Evaluation) =>
  ["self", "response", "sign"].includes(e.step) ? e.owner : MOCK_CURRENT_PERFORMER;
export const canSelfEvaluate = (e: Evaluation, performer: string) => e.owner === performer;
/** Đơn vị tổng hợp/phát hành kết quả theo cấu hình luồng duyệt của Khối. */
export const officeFor = (e: Evaluation) =>
  handlerFor(e.block, stageOf(e.step) === "dispatch" ? "dispatch" : "office");
export const appendixFor = (_e: Evaluation) => "Phụ lục Kết quả";
export const STEPS: { key: Step; label: string; actor: string }[] = [
  { key: "self", label: "Chờ tự đánh giá", actor: "CQĐV/CQ" },
  { key: "office", label: "Văn phòng thẩm định", actor: "Văn phòng" },
  { key: "support", label: "Tổ giúp việc đang đánh giá", actor: "Tổ giúp việc" },
  { key: "cqtt", label: "CQTT rà soát (luồng cũ)", actor: "CQTT" },
  { key: "response", label: "Chờ CQ/CQĐV phản hồi", actor: "CQĐV/CQ" },
  { key: "cqtt_report", label: "Tổng hợp báo cáo", actor: "CQTT" },
  { key: "council", label: "CQTT đang đánh giá", actor: "VP · CQ Chính trị" },
  { key: "ceo", label: "Đang trình ký", actor: "GĐ" },
  { key: "council_adjust", label: "Chờ CQTT điều chỉnh", actor: "CQTT" },
  { key: "approved", label: "Gửi kết quả đã duyệt", actor: "CQTT" },
  { key: "dispatch", label: "Phân phối kết quả", actor: "VP / Ban CL" },
  { key: "sign", label: "Trình ký phiếu ĐG", actor: "CQĐV/CQ" },
  { key: "done", label: "Đã phê duyệt", actor: "CQĐV/CQ" },
  { key: "custom", label: "Bước bổ sung", actor: "Theo cấu hình" },
];
export const MAIN_STEPS = [
  { key: "self", label: "Chờ tự đánh giá", actor: "CQĐV/CQ" },
  { key: "office", label: "Văn phòng thẩm định", actor: "Văn phòng" },
  { key: "support", label: "Tổ giúp việc đang đánh giá", actor: "VP · CQ Chính trị · TCNL · Ban CL" },
  // CQTT (Văn phòng · Cơ quan Chính trị) làm luôn phần việc của Hội đồng: chấm, tổng hợp KI, trình ký GĐ.
  { key: "council", label: "CQTT đang đánh giá", actor: "VP · CQ Chính trị" },
  { key: "ceo", label: "Đang trình ký", actor: "GĐ" },
  { key: "approved", label: "Đã phê duyệt", actor: "CQTT → VP/Ban CL → CQĐV/CQ" },
] as const;
export type MainStage = (typeof MAIN_STEPS)[number]["key"];
const MAIN_OF_STAGE: Record<StageKey, MainStage> = { self: "self", office: "office", support: "support", cqtt: "council", council: "council", ceo: "ceo", dispatch: "approved", sign: "approved" };
/** Nhóm trạng thái chính của hồ sơ; bước tùy chỉnh thuộc nhóm của bước đặt trước nó. */
export function mainStageOf(e: Evaluation): MainStage {
  if (e.step !== "custom") return mainStage(e.step);
  return MAIN_OF_STAGE[customStageOf(e.block, e.customStageId)?.after ?? "council"];
}
/** Vai trò xử lý hồ sơ ở bước hiện tại (bước tùy chỉnh lấy theo cấu hình). */
export const roleOf = (e: Evaluation): PreviewRole =>
  e.step === "custom" ? (customStageOf(e.block, e.customStageId)?.role ?? "council") : stageRole[e.step];
/** Nhãn trạng thái hiển thị (bước tùy chỉnh dùng tên bước). */
export const statusLabelOf = (e: Evaluation) =>
  e.step === "custom" ? (customStageOf(e.block, e.customStageId)?.name ?? "Bước bổ sung")
    : e.block === "Khối Đơn vị" && e.bclSigningStatus === "approved" ? "Đã trình ký"
    : e.block === "Khối Đơn vị" && e.bclSigningStatus === "pending" ? "Đang trình ký CV"
    : e.block === "Khối Đơn vị" && e.step === "office" && e.officeSummarized ? "BCL đã thẩm định"
    : e.block === "Khối Đơn vị" && e.step === "office" ? "BCL thẩm định"
    : e.step === "self" && e.officeReturnPending ? (e.block === "Khối Đơn vị" ? "Chờ CQĐV phản hồi" : "Chờ CQ/CQĐV phản hồi") : STATUS[e.step].label;
export const statusToneOf = (e: Evaluation): StatusTone =>
  e.step === "self" && e.officeReturnPending ? "warning" : STATUS[e.step].tone;
export function mainStage(step: Step): MainStage {
  if (step === "custom") return "council";
  if (step === "cqtt" || step === "response" || step === "cqtt_report") return "council";
  if (step === "council_adjust") return "council";
  if (["approved", "dispatch", "sign", "done"].includes(step)) return "approved";
  return step as MainStage;
}
export type StatusTone =
  "pending" | "info" | "review" | "council" | "warning" | "danger" | "success" | "muted";
const statusTones: Record<Step, StatusTone> = {
  self: "pending",
  office: "info",
  support: "info",
  cqtt: "review",
  response: "warning",
  cqtt_report: "review",
  council: "council",
  council_adjust: "warning",
  ceo: "danger",
  approved: "success",
  dispatch: "success",
  sign: "success",
  done: "success",
  custom: "review",
};
export const STATUS = Object.fromEntries(
  STEPS.map((s) => [s.key, { label: s.label, tone: statusTones[s.key] }]),
) as Record<Step, { label: string; tone: StatusTone }>;
export type UnitSection = "A" | "B" | "C" | "D" | "E" | "F";
export type UnitSubsection = "B-I" | "B-II" | "B-III" | "C-I" | "C-II" | "C-III" | "D-II" | "E-I";
export type Criterion = {
  group: "A" | "B-I" | "B-II";
  /** Nhóm hiển thị riêng của biểu mẫu Khối Đơn vị theo sheet Chốt_Đánh giá TGD_Q2.26. */
  unitSection?: UnitSection | undefined;
  /** Tiểu mục theo sheet Chốt_Đánh giá TGD_Q2.26. */
  unitSubsection?: UnitSubsection | undefined;
  goal: string;
  kpi: string;
  unit: string;
  method?: string | undefined;
  startDate?: string | undefined;
  endDate?: string | undefined;
  weight: number;
  /** Chỉ tiêu được giao trong đúng kỳ đánh giá, dùng cho biểu mẫu Khối Đơn vị. */
  assignedTarget?: string | undefined;
  target: { t: string; b: string; s: string };
  result: string;
  self: number;
  council?: number | undefined;
  /** QLTT (CQTT) đánh giá từng công việc, thang 1–5. */
  cqtt?: number | undefined;
};
export const UNIT_SECTION_LABELS: Record<UnitSection, string> = {
  A: "A. CHUYỂN DỊCH NVT",
  B: "B. NHÓM KPI TÀI CHÍNH",
  C: "C. NHÓM KPI KHÁCH HÀNG",
  D: "D. CHỈ TIÊU QUY TRÌNH/VẬN HÀNH NỘI BỘ",
  E: "E. NHÓM KPI PHÁT TRIỂN TỔ CHỨC",
  F: "F. ĐIỂM CỘNG",
};
export const UNIT_SUBSECTION_LABELS: Partial<Record<UnitSection, { key: UnitSubsection; label: string }[]>> = {
  B: [{ key: "B-I", label: "I. DOANH THU" }, { key: "B-II", label: "II. LỢI NHUẬN TRƯỚC THUẾ" }, { key: "B-III", label: "III. DÒNG TIỀN" }],
  C: [{ key: "C-I", label: "I. QUY MÔ KHÁCH HÀNG" }, { key: "C-II", label: "II. CHẤT LƯỢNG KHÁCH HÀNG" }, { key: "C-III", label: "III. CHẤT LƯỢNG DỊCH VỤ" }],
  D: [{ key: "D-II", label: "II. KPI QUY TRÌNH" }],
  E: [{ key: "E-I", label: "I. GÌN GIỮ NHÂN TÀI" }],
};
export function defaultUnitSection(criterion: Pick<Criterion, "group" | "goal" | "kpi">): UnitSection {
  const text = `${criterion.goal} ${criterion.kpi}`.toLowerCase();
  if (criterion.group === "A") return "A";
  if (text.includes("doanh thu") || text.includes("tài chính") || text.includes("chi phí") || text.includes("quyết toán")) return "B";
  if (text.includes("khách") || text.includes("sla") || text.includes("hài lòng")) return "C";
  if (text.includes("đào tạo") || text.includes("nhân tài")) return "E";
  return "D";
}
export function defaultUnitSubsection(criterion: Pick<Criterion, "group" | "goal" | "kpi"> & { unitSection?: UnitSection | undefined }): UnitSubsection | undefined {
  const section = criterion.unitSection ?? defaultUnitSection(criterion);
  const value = `${criterion.goal} ${criterion.kpi}`.toLowerCase();
  if (section === "B") return value.includes("doanh thu") ? "B-I" : value.includes("lợi nhuận") || value.includes("thuế") || value.includes("chi phí") || value.includes("tài chính") ? "B-II" : "B-III";
  if (section === "C") return value.includes("quy mô") || value.includes("số lượng khách") ? "C-I" : value.includes("chất lượng khách") || value.includes("hài lòng") ? "C-II" : "C-III";
  if (section === "D") return "D-II";
  if (section === "E") return "E-I";
  return undefined;
}
export function assignedTargetPeriodLabel(period: string): string {
  const match = period.match(/^Quý\s+(I|II|III|IV)\/(\d{4})$/);
  if (!match) return "Chỉ tiêu giao";
  return `Chỉ tiêu giao Quý ${match[1]}/${match[2]}`;
}
export type HistoryEntry = {
  actorName?: string;
  actorId?: string;
  at: string;
  role: PreviewRole;
  action: string;
  note: string;
  before: string;
  after: string;
};
export type Evaluation = {
  /** Ý kiến của các bộ phận Tổ giúp việc (không bắt buộc). */
  supportOpinions?: SupportOpinion[] | undefined;
  id: string;
  unit: string;
  block: "Khối Cơ quan" | "Khối Đơn vị";
  period: string;
  owner: string;
  step: Step;
  deadline: string;
  evaluationDate?: string;
  updated: string;
  criteria: Criterion[];
  history?: HistoryEntry[];
  employeeId?: string;
  jobTitle?: string;
  location?: string;
  assignmentRef?: string;
  selfSubmittedAt?: string;
  /** Văn phòng yêu cầu CQ/CQĐV điều chỉnh trước khi thẩm định tiếp. */
  officeReturnPending?: boolean;
  officeBatchId?: string | undefined;
  cqttKey?: number | undefined;
  cqttFunction?: number | undefined;
  /** CQTT đã tổng hợp điểm nhóm từ chi tiết đánh giá từng công việc. */
  cqttSummarized?: boolean | undefined;
  /** Bộ phận xác nhận (mặc định Cơ quan Chính trị) đã xác nhận Tổng hợp KI cả lô: Văn phòng (CQTT) mới được trình ký GĐ. */
  councilConfirmed?: { role: PreviewRole; at: string; actorName?: string } | undefined;
  /** Từng bộ phận đã xác nhận (khi cấu hình nhiều bộ phận, đủ tất cả mới có councilConfirmed). */
  councilConfirmations?: { role: PreviewRole; at: string; actorName?: string }[] | undefined;
  /** Bộ phận xác nhận gửi điều chỉnh cho Văn phòng (CQTT); xoá khi xác nhận lại. */
  councilAdjustRequest?: { role: PreviewRole; note: string; at: string; actorName?: string } | undefined;
  /** Văn phòng thẩm định đã bấm Tổng hợp đánh giá: phiếu có dữ liệu ở tab Tổng hợp đánh giá. */
  officeSummarized?: boolean | undefined;
  /** Văn phòng Tổ giúp việc đã thẩm định xong phiếu, trước khi tổng hợp gửi CQTT. */
  supportReviewed?: boolean | undefined;
  /** Văn phòng Tổ giúp việc đã tạo dữ liệu tại tab Tổng hợp đánh giá. */
  supportSummarized?: boolean | undefined;
  cqttAdjustmentPercent?: number | undefined;
  proposedKi?: Ki | undefined;
  reviewAssistant?: string;
  reviewRemark?: string;
  councilSummaryCreated?: boolean;
  councilReviewed?: boolean;
  councilTaskScored?: boolean;
  councilScore?: number | undefined;
  ki?: Ki | undefined;
  note?: string;
  response?: "Tiếp thu" | "Bảo lưu";
  responseNote?: string;
  /** Dữ liệu cá nhân tại thời điểm CQTT gửi điều chỉnh — dùng để giữ nguyên khi CQ/CQĐV bảo lưu. */
  responseBaseline?: Criterion[] | undefined;
  locationCompliance?: string;
  laborCompliance?: string;
  cultureCompliance?: string;
  /** Bước tùy chỉnh hiện tại (khi step = "custom"). */
  customStageId?: string | undefined;
  /** Bước cố định đặt trước bước tùy chỉnh — để đi tiếp nếu bước tùy chỉnh bị xóa khỏi cấu hình. */
  customAfter?: StageKey | undefined;
  /** Thời điểm hồ sơ vào bước hiện tại (ISO) — dùng tính hạn xử lý. */
  stageEnteredAt?: string;
  /** GĐ đã điều chỉnh trực tiếp điểm/Ki của CQTT trước khi phê duyệt. */
  ceoAdjusted?: boolean;
  approvedScore?: number | undefined;
  approvedKi?: Ki | undefined;
  submittedForSignatureAt?: string;
  directorSigningId?: string;
  directorSigningStatus?: "pending" | "approved" | "returned";
  /** BCL đã gửi thông báo đến CQĐV tương ứng. */
  unitNotifiedAt?: string;
  /** CQĐV đã hoàn tất trình ký và gửi kết quả về CQTT/Cơ quan Chính trị. */
  unitResultSentAt?: string;
  /** Ban Chiến lược đã trình ký công văn tổng hợp kết quả khối đơn vị. */
  bclSigningStatus?: "pending" | "approved";
};
export type Draft = { /** Bước đích người xử lý chọn khi trả về (không lưu vào hồ sơ). */ returnStage?: StageKey } & Partial<
  Pick<
    Evaluation,
    | "criteria"
    | "cqttKey"
    | "cqttFunction"
    | "cqttAdjustmentPercent"
    | "proposedKi"
    | "reviewAssistant"
    | "reviewRemark"
    | "councilScore"
    | "ki"
    | "note"
    | "response"
    | "responseNote"
    | "locationCompliance"
    | "laborCompliance"
    | "cultureCompliance"
    | "supportSummarized"
  >
>;
export type Action =
  "submit" | "send" | "sign_letter" | "return" | "request" | "respond" | "finish" | "approve" | "sign";
export const stageRole: Record<Step, PreviewRole> = {
  self: "performer",
  office: "office",
  support: "support_office",
  cqtt: "cqtt",
  response: "performer",
  cqtt_report: "cqtt",
  council: "council",
  ceo: "ceo",
  council_adjust: "council",
  approved: "council",
  dispatch: "office",
  sign: "performer",
  done: "performer",
  custom: "council",
};
export const selfEditable = (e: Evaluation, role: PreviewRole) =>
  isPerformerRole(role) && e.step === "self";
export const totalScore = (items: Criterion[]) =>
  Math.round(items.reduce((n, c) => n + c.weight * c.self, 0) * 100) / 100;
/** Điểm tổng trên biểu mẫu Khối Đơn vị: điểm KPI + điểm cộng, tối đa 5. */
export const unitKpiScore = (items: Criterion[]) => totalScore(items.filter((c) => c.unitSection !== undefined && c.unitSection !== "F"));
export const unitBonusScore = (items: Criterion[]) =>
  Math.round(items.filter((c) => c.unitSection === "F").reduce((n, c) => n + c.self, 0) * 100) / 100;
export const unitTotalScore = (items: Criterion[]) =>
  Math.round((unitKpiScore(items) + unitBonusScore(items)) * 100) / 100;
/** Điểm KPI + điểm cộng theo một cột chấm điểm của biểu mẫu đơn vị. */
export const unitScoreTotal = (items: Criterion[], field: "self" | "cqtt" | "council") => {
  const value = (c: Criterion) => Number(c[field] ?? 0);
  const kpi = items.filter((c) => c.unitSection !== undefined && c.unitSection !== "F").reduce((sum, c) => sum + c.weight * value(c), 0);
  const bonus = items.filter((c) => c.unitSection === "F").reduce((sum, c) => sum + value(c), 0);
  return Math.round((kpi + bonus) * 100) / 100;
};
export const groupScore = (e: Evaluation, key: boolean) =>
  totalScore(e.criteria.filter((c) => (c.group === "A") === key));
/** Điểm nhóm CQTT tính từ điểm chấm từng công việc; null khi chưa chấm đủ. */
export const cqttScoredCount = (items: Criterion[]) => items.filter((c) => c.cqtt !== undefined).length;
export function cqttGroupsFromTasks(items: Criterion[]): { cqttKey: number; cqttFunction: number } | null {
  if (!items.length || cqttScoredCount(items) !== items.length) return null;
  const sum = (key: boolean) =>
    Math.round(items.filter((c) => (c.group === "A") === key).reduce((n, c) => n + c.weight * c.cqtt!, 0) * 100) / 100;
  return { cqttKey: sum(true), cqttFunction: sum(false) };
}
export const cqttTaskTotal = (items: Criterion[]) =>
  Math.round(items.reduce((n, c) => n + c.weight * (c.cqtt ?? 0), 0) * 100) / 100;
/**
 * Điểm "CQTT đánh giá (phân bổ)" cho từng công việc: lấy trực tiếp điểm CQTT đã chấm từng công việc;
 * hồ sơ cũ chỉ có điểm nhóm thì phân bổ theo tỷ lệ điểm tự đánh giá.
 */
export function cqttTaskScores(criteria: Criterion[], total: number | null): (number | null)[] | null {
  if (criteria.length && criteria.every((c) => c.cqtt !== undefined)) return criteria.map((c) => c.cqtt!);
  if (total === null) return null;
  try { return allocateCouncilScores(criteria, total).map((c) => c.council ?? null); } catch { return null; }
}
/** Freeze the CQTT reference at the point it was returned, including legacy allocations. */
export function responseScoreLimits(e: Evaluation, items: Criterion[] = e.criteria): (number | null)[] {
  const baseline = e.responseBaseline ?? e.criteria;
  const scores = cqttTaskScores(baseline, cqttTotal(e));
  return items.map(c => {
    const index = baseline.findIndex(original => original.group === c.group && original.goal === c.goal);
    const score = index < 0 ? null : scores?.[index];
    return score == null ? null : Math.round(score * 100) / 100;
  });
}
function validateResponseScores(e: Evaluation, items: Criterion[]) {
  const limits = responseScoreLimits(e, items);
  items.forEach((c, i) => {
    if (c.self > 0 && (limits[i] == null || c.self > limits[i]! + 0.000001))
      throw new Error(`Điểm tự đánh giá nhiệm vụ ${i + 1} phải bằng hoặc nhỏ hơn điểm CQTT (${limits[i] ?? "chưa có điểm"}).`);
  });
}
export const cqttTotal = (e: Evaluation) =>
  e.cqttKey === undefined || e.cqttFunction === undefined
    ? null
    : Math.round((e.cqttKey + e.cqttFunction) * 100) / 100;
// decimals: bước phản hồi nhận điểm CQTT phân bổ (số lẻ) điền ngược vào cột tự đánh giá.
export const scoresComplete = (items: Criterion[], decimals = false) =>
  items.length > 0 &&
  items.every((c) => (decimals ? Number.isFinite(c.self) : Number.isInteger(c.self)) && c.self >= 1 && c.self <= 5);
export function rating(score: number) {
  if (score >= 4.5) return { ki: "A+" as Ki, label: "Vượt xa yêu cầu" };
  if (score >= 3.5) return { ki: "A" as Ki, label: "Vượt yêu cầu" };
  if (score >= 2.5) return { ki: "B" as Ki, label: "Đạt yêu cầu" };
  if (score >= 2) return { ki: "C" as Ki, label: "Gần đạt yêu cầu" };
  return { ki: "D" as Ki, label: "Không đạt yêu cầu" };
}
export function kiError(e: Evaluation): string {
  if (e.councilScore === undefined) return e.ki === "K" ? "" : "Không đánh giá phải xếp Ki K.";
  if (e.ki === "K") return "Có điểm đánh giá phải xếp Ki khác K.";
  if (!e.ki) return "Vui lòng chọn Ki.";
  if (
    (e.locationCompliance === "Không tuân thủ" ||
      e.laborCompliance === "Bị xử lý kỷ luật lao động" ||
      e.councilScore < 2) &&
    e.ki !== "D"
  )
    return "Điều kiện đánh giá/tuân thủ yêu cầu Ki D.";
  if (
    e.laborCompliance === "Vi phạm nhưng chưa đến mức bị xử lý kỷ luật" &&
    ["A+", "A"].includes(e.ki)
  )
    return "Vi phạm nội quy: Ki tối đa B.";
  if (e.councilScore < 2.5 && ["A+", "A"].includes(e.ki)) return "Gần đạt yêu cầu: Ki tối đa B.";
  if (e.councilScore < 3.5 && e.ki === "A+") return "Đạt yêu cầu chưa đủ điều kiện Ki A+.";
  return "";
}
/** Keep self-score ratios until a goal reaches the 1–5 bounds; solve the weighted total. */
export function allocateCouncilScores(
  criteria: Criterion[],
  target: number | undefined,
): Criterion[] {
  if (target === undefined) return criteria.map((c) => ({ ...c, council: undefined }));
  if (!Number.isFinite(target) || target < 1 || target > 5)
    throw new Error("Tổng điểm phân bổ phải từ 1–5.");
  const weight = criteria.reduce((sum, c) => sum + c.weight, 0);
  if (
    !criteria.length ||
    !Number.isFinite(weight) ||
    Math.abs(weight - 1) > 1e-8 ||
    criteria.some(
      (c) =>
        !Number.isFinite(c.weight) ||
        c.weight < 0 ||
        !Number.isFinite(c.self) ||
        c.self < 1 ||
        c.self > 5,
    )
  ) {
    throw new Error("Cần đủ điểm tự đánh giá 1–5 và tổng tỷ trọng 100% để phân bổ.");
  }
  const score = (c: Criterion, factor: number) => Math.max(1, Math.min(5, c.self * factor));
  let low = 0,
    high = 5;
  for (let iteration = 0; iteration < 80; iteration++) {
    const factor = (low + high) / 2;
    const total = criteria.reduce((sum, c) => sum + (c.weight / weight) * score(c, factor), 0);
    if (total < target) low = factor;
    else high = factor;
  }
  const factor = (low + high) / 2;
  return criteria.map((c) => ({
    ...c,
    council: target === 1 || target === 5 ? target : score(c, factor),
  }));
}
export function allocatedTotal(criteria: Criterion[]): number | null {
  if (!criteria.length || criteria.some((c) => c.council === undefined)) return null;
  return Math.round(criteria.reduce((sum, c) => sum + c.weight * c.council!, 0) * 100) / 100;
}
export function templateResult(e: Evaluation) {
  const unreviewed = e.step === "council" && !e.councilReviewed;
  const score = unreviewed ? undefined : e.approvedScore ?? e.councilScore,
    ki = unreviewed ? undefined : e.approvedKi ?? e.ki;
  const completion =
    ki === "K"
      ? "Không đánh giá"
      : !ki
        ? "Chưa xếp Ki"
        : ki === "D" &&
            ((score ?? 0) < 2.5 ||
              e.locationCompliance === "Không tuân thủ" ||
              e.laborCompliance !== "Tuân thủ")
          ? "Không hoàn thành NV/CV"
          : "Hoàn thành NV/CV";
  return {
    score: score ?? null,
    ki: ki ?? "—",
    rating:
      score === undefined ? (ki === "K" ? "Không đánh giá" : "Chưa đánh giá") : rating(score).label,
    completion,
  };
}
function record(
  e: Evaluation,
  next: Evaluation,
  role: PreviewRole,
  action: string,
  note: string,
  at: string,
): Evaluation {
  const snapshot = (x: Evaluation) =>
    JSON.stringify({
      step: x.step,
      cqttKey: x.cqttKey,
      cqttFunction: x.cqttFunction,
      cqtt: cqttTotal(x),
      council: x.councilScore,
      proposedKi: x.proposedKi,
      cqttAdjustmentPercent: x.cqttAdjustmentPercent,
      reviewAssistant: x.reviewAssistant,
      reviewRemark: x.reviewRemark,
      ki: x.ki,
      location: x.locationCompliance,
      labor: x.laborCompliance,
      culture: x.cultureCompliance,
      response: x.response,
      responseNote: x.responseNote,
      criteria: x.criteria,
    });
  const enteredNewStage =
    stageOf(next.step) !== stageOf(e.step) ||
    next.customStageId !== e.customStageId ||
    (next.step !== e.step && ["response", "council_adjust", "custom"].includes(next.step));
  return {
    ...next,
    updated: at,
    ...(enteredNewStage ? { stageEnteredAt: new Date().toISOString() } : {}),
    history: [
      ...(e.history ?? []),
      { at, role, action, note, before: snapshot(e), after: snapshot(next) },
    ],
  };
}
/** CQTT tổng hợp: điểm nhóm Thường trực đánh giá lấy từ chi tiết đánh giá từng công việc. */
export const cqttTasksComplete = (e: Evaluation) => cqttGroupsFromTasks(e.criteria) !== null;
/** Có thể tổng hợp: đủ điểm từng công việc, hoặc hồ sơ cũ đã có điểm nhóm CQTT. */
export const cqttSummarizable = (e: Evaluation) => cqttTasksComplete(e) || cqttTotal(e) !== null;
/** Tab Tổng hợp đánh giá của CQTT chỉ có dữ liệu sau khi bấm Tổng hợp đánh giá. */
export const cqttInSummary = (e: Evaluation) => !["cqtt", "cqtt_report"].includes(e.step) || !!e.cqttSummarized;
export function summarizeCqtt(e: Evaluation, role: PreviewRole, at: string): Evaluation {
  if (role !== "cqtt" || !["cqtt", "cqtt_report"].includes(e.step)) throw new Error("Chỉ CQTT tổng hợp hồ sơ đang rà soát.");
  const fromTasks = cqttGroupsFromTasks(e.criteria);
  const groups = fromTasks ?? (cqttTotal(e) !== null ? { cqttKey: e.cqttKey!, cqttFunction: e.cqttFunction! } : null);
  if (!groups) throw new Error(`${e.id}: chưa đánh giá đủ từng công việc.`);
  const next = { ...e, ...groups, cqttSummarized: true };
  return record(e, next, role, "Tổng hợp đánh giá", "Tổng hợp từ chi tiết đánh giá từng công việc", at);
}
/** Phiếu ở bước CQTT đã tổng hợp KI nhưng chưa được bộ phận xác nhận đồng ý → chưa được trình ký GĐ. */
export const needsCouncilConfirm = (e: Evaluation) => councilConfirmers(e.block).length > 0 && !e.councilConfirmed;
/** Trạng thái xác nhận của lô Tổng hợp KI. */
export type CouncilConfirmState = "none" | "pending" | "confirmed" | "adjust";
export function councilConfirmState(e: Evaluation): CouncilConfirmState {
  if (!councilConfirmers(e.block).length) return "none";
  if (e.councilConfirmed) return "confirmed";
  return e.councilAdjustRequest ? "adjust" : "pending";
}
function assertCouncilConfirmer(e: Evaluation, role: PreviewRole) {
  if (!["council", "council_adjust"].includes(e.step) || !e.councilSummaryCreated) throw new Error(`${e.id}: chỉ xác nhận phiếu CQTT đã tổng hợp KI, chưa trình ký.`);
  if (!councilConfirmers(e.block).includes(role)) throw new Error(`${ROLES[role]} không có quyền xác nhận Tổng hợp KI của ${e.block}.`);
}
/** Bộ phận xác nhận đồng ý Tổng hợp KI (thao tác cả lô gọi cho từng phiếu). */
export function confirmCouncilSummary(e: Evaluation, role: PreviewRole, at: string, actorName?: string): Evaluation {
  assertCouncilConfirmer(e, role);
  const { councilAdjustRequest: _a, ...rest } = e;
  const mine = { role, at, ...(actorName ? { actorName } : {}) };
  const confirmations = [...(e.councilConfirmations ?? []).filter((c) => c.role !== role), mine];
  const all = councilConfirmers(e.block).every((r) => confirmations.some((c) => c.role === r));
  return record(e, { ...rest, councilConfirmations: confirmations, councilConfirmed: all ? mine : undefined }, role, `Xác nhận Tổng hợp KI — ${ROLES[role]}`, "", at);
}
/** Bộ phận xác nhận không đồng ý: gửi điều chỉnh cho Văn phòng (CQTT); phiếu vẫn ở bước CQTT, không trả về. */
export function requestCouncilAdjust(e: Evaluation, role: PreviewRole, note: string, at: string, actorName?: string): Evaluation {
  assertCouncilConfirmer(e, role);
  if (!councilConfirmCanAdjust(e.block)) throw new Error(`${ROLES[role]} không có quyền gửi điều chỉnh ở bước CQTT.`);
  const text = note.trim();
  if (!text) throw new Error("Vui lòng nhập nội dung cần Văn phòng (CQTT) điều chỉnh.");
  const { councilConfirmed: _c, councilConfirmations: _cs, ...rest } = e;
  return record(e, { ...rest, councilAdjustRequest: { role, note: text, at, ...(actorName ? { actorName } : {}) } }, role, "Gửi điều chỉnh — Văn phòng (CQTT)", text, at);
}
/** Tab Tổng hợp đánh giá của Văn phòng thẩm định chỉ có dữ liệu sau khi bấm Tổng hợp đánh giá. */
export const officeInSummary = (e: Evaluation) => e.step !== "office" || !!e.officeSummarized;
export function summarizeOffice(e: Evaluation, role: PreviewRole, at: string): Evaluation {
  if (!(["office", "strategy"] as PreviewRole[]).includes(role) || e.step !== "office") throw new Error("Chỉ Văn phòng thẩm định hoặc Ban Chiến lược tổng hợp phiếu đang chờ thẩm định.");
  if (role === "strategy" && e.block === "Khối Đơn vị" && e.criteria.some((c) => c.unitSection !== "F" && c.cqtt === undefined)) throw new Error(`${e.id}: chưa chấm đủ điểm BCL cho các KPI.`);
  if (e.officeSummarized) return e;
  const bclScore = role === "strategy" && e.block === "Khối Đơn vị" ? unitScoreTotal(e.criteria, "cqtt") : undefined;
  const next = { ...e, officeSummarized: true, ...(bclScore !== undefined ? { councilScore: bclScore, ki: rating(bclScore).ki } : {}) };
  return record(e, next, role, "Tổng hợp đánh giá", "", at);
}
export function saveDraft(e: Evaluation, role: PreviewRole, draft: Draft, at: string): Evaluation {
  const { returnStage: _returnStage, ...patch } = draft;
  const strategyOfficeReview = role === "strategy" && e.block === "Khối Đơn vị" && e.step === "office";
  if (
    ((!strategyOfficeReview && roleOf(e) !== role) ||
    ["approved", "dispatch", "sign", "done"].includes(e.step)
  )
  )
    throw new Error("Vai trò hoặc trạng thái không cho phép sửa hồ sơ.");
  if (e.step === "ceo") throw new Error("Hồ sơ đang trình ký; không được sửa điểm trên màn Đánh giá.");
  let next = { ...e };
  const unitStrategyReview = strategyOfficeReview || (role === "office" && e.block === "Khối Đơn vị" && e.step === "office");
  const allowed =
    unitStrategyReview
      ? ["criteria", "reviewAssistant", "reviewRemark", "locationCompliance", "laborCompliance", "cultureCompliance"]
      : role === "office" && e.step === "office"
      ? ["reviewAssistant", "reviewRemark"]
      : selfEditable(e, role)
        ? ["criteria"]
        : role === "cqtt" && e.step === "cqtt"
          ? ["criteria", "cqttKey", "cqttFunction", "cqttAdjustmentPercent", "note", "proposedKi", "reviewAssistant", "reviewRemark", "locationCompliance", "laborCompliance", "cultureCompliance"]
          : role === "cqtt" && e.step === "cqtt_report"
            // Đánh giá lại phiếu đã Hoàn tất: sửa điểm QLTT từng công việc (phải tổng hợp lại) và tuân thủ.
            ? ["criteria", "note", "locationCompliance", "laborCompliance", "cultureCompliance"]
          : role === "council"
            ? [
                "criteria",
                "councilScore",
                "ki",
                "locationCompliance",
                "laborCompliance",
                "cultureCompliance",
                "note",
              ]
            : isPerformerRole(role) && e.step === "response"
              ? ["response", "responseNote", "criteria"]
              : [];
  if (Object.keys(patch).some((k) => !allowed.includes(k)))
    throw new Error("Không được sửa trường dữ liệu ở bước này.");
  if (role === "council" && e.councilTaskScored && "councilScore" in patch && patch.councilScore !== e.councilScore)
    throw new Error("Điểm đánh giá được tổng hợp từ chi tiết công việc. Vui lòng sửa điểm tại chi tiết công việc.");
  if (patch.criteria && e.step === "response") {
    // Tiếp thu: cá nhân được cập nhật lại toàn bộ dữ liệu đã chấm (nhiệm vụ, tỷ trọng, kết quả, điểm).
    if (!patch.criteria.length) throw new Error("Phiếu phải có ít nhất một nhiệm vụ.");
    if (patch.criteria.some((c) => !Number.isFinite(c.self) || c.self < 0 || c.self > 5))
      throw new Error("Điểm tự đánh giá từ 1–5.");
    validateResponseScores(e, patch.criteria);
    next.responseBaseline = e.responseBaseline ?? e.criteria.map(c => ({ ...c, target: { ...c.target } }));
    next.criteria = patch.criteria.map((c) => ({ ...c, target: { ...c.target }, council: undefined, cqtt: (e.responseBaseline ?? e.criteria).find(original => original.group === c.group && original.goal === c.goal)?.cqtt }));
  } else if (patch.criteria && role === "council") {
    if (patch.criteria.length !== e.criteria.length) throw new Error("Không được thay đổi mục tiêu gốc.");
    next.criteria = e.criteria.map((c, i) => {
      const value = patch.criteria![i]!.council;
      if (value !== undefined && (!Number.isFinite(value) || value < 1 || value > 5))
        throw new Error("Điểm CQTT từng công việc phải từ 1 đến 5.");
      return { ...c, council: value };
    });
    next.councilTaskScored = true;
    if (next.criteria.some((c, i) => c.council !== e.criteria[i]!.council)) next.councilSummaryCreated = false;
  } else if (patch.criteria && (role === "cqtt" || unitStrategyReview)) {
    // CQTT đánh giá từng công việc (cột QLTT đánh giá): chỉ ghi điểm CQTT, không sửa dữ liệu cá nhân.
    if (!unitStrategyReview && patch.criteria.length !== e.criteria.length)
      throw new Error("Không được thay đổi mục tiêu gốc.");
    const incomingCriteria = patch.criteria!;
    if (unitStrategyReview) {
      const originalKpis = e.criteria.filter((c) => c.unitSection !== "F");
      const incomingKpis = incomingCriteria.filter((c) => c.unitSection !== "F");
      if (incomingKpis.length !== originalKpis.length || incomingKpis.some((c, i) => c.goal !== originalKpis[i]?.goal))
        throw new Error("Chỉ được thêm, sửa hoặc xóa mục Điểm cộng; không được thay đổi mục tiêu KPI gốc.");
    }
    next.criteria = incomingCriteria.map((incoming, i) => {
      const original = unitStrategyReview && incoming.unitSection === "F" ? undefined : e.criteria[i];
      const c = original ?? incoming;
      if (incoming.cqtt !== undefined && (!Number.isFinite(incoming.cqtt) || incoming.cqtt < (e.block === "Khối Đơn vị" && c.unitSection === "F" ? 0 : 1) || incoming.cqtt > 5 || (e.block === "Khối Đơn vị" && c.unitSection === "F" && Math.round(incoming.cqtt * 100) !== incoming.cqtt * 100)))
        throw new Error("Điểm QLTT đánh giá từng công việc phải từ 1 đến 5; riêng điểm cộng được nhập từ 0 đến 5, tối đa 2 số thập phân.");
      if (e.block === "Khối Đơn vị" && c.unitSection === "F" && (incoming.cqtt ?? 0) > 0 && !incoming.result.trim())
        throw new Error("Điểm cộng QLTT lớn hơn 0 phải có giải trình.");
      return { ...c, cqtt: incoming.cqtt, ...(unitStrategyReview && c.unitSection === "F" ? { result: incoming.result } : {}) };
    });
    // Sửa điểm chi tiết sau khi đã tổng hợp thì cần tổng hợp lại.
    if (next.criteria.some((c, i) => c.cqtt !== e.criteria[i]!.cqtt)) next.cqttSummarized = false;
  } else if (patch.criteria) {
    if (patch.criteria.length !== e.criteria.length)
      throw new Error("Không được thay đổi mục tiêu gốc.");
    next.criteria = e.criteria.map((c, i) => {
      const incoming = patch.criteria![i]!;
      if (!Number.isFinite(incoming.self) || incoming.self < 0 || incoming.self > 5 || (e.block === "Khối Đơn vị" && c.unitSection === "F" ? Math.round(incoming.self * 100) !== incoming.self * 100 : !Number.isInteger(incoming.self)))
        throw new Error("Điểm tự đánh giá phải từ 1 đến 5; riêng điểm cộng được nhập từ 0 đến 5, tối đa 2 số thập phân.");
      return { ...c, self: incoming.self, result: incoming.result };
    });
  }
  const { criteria: ignored, ...fields } = patch;
  next = { ...next, ...fields };
  // Điểm nhóm CQTT chỉ cập nhật khi CQTT bấm Tổng hợp đánh giá (summarizeCqtt) hoặc chuyển bước.
  for (const key of ["cqttKey", "cqttFunction", "councilScore"] as const) {
    const value = next[key];
    if (
      value !== undefined &&
      (!Number.isFinite(value) || value < (key === "councilScore" ? 1 : 0) || value > 5)
    )
      throw new Error("Điểm đánh giá không hợp lệ (1–5; điểm nhóm 0–5).");
  }
  if (next.proposedKi !== undefined && !["A+", "A", "B", "C", "D", "K"].includes(next.proposedKi))
    throw new Error("Đề xuất Ki không hợp lệ.");
  // Văn phòng (CQTT) sửa điểm/tuân thủ sau khi đã được xác nhận thì cần bộ phận xác nhận lại.
  if (role === "council" && next.councilConfirmations?.length && JSON.stringify({ ...next, updated: "" }) !== JSON.stringify({ ...e, updated: "" })) { delete next.councilConfirmed; delete next.councilConfirmations; }
  if (cqttTotal(next) !== null && cqttTotal(next)! > 5)
    throw new Error("Tổng điểm CQTT không được vượt 5.");
  if (role === "cqtt") {
    const score = cqttTotal(next);
    if (score !== null && next.proposedKi) { cqttScoreForKi(next, next.proposedKi, score); const issue = kiError({ ...next, councilScore: score, ki: next.proposedKi }); if (issue) throw new Error(issue); }
  }
  if (role === "cqtt")
    for (const key of [true, false]) {
      const value = key ? next.cqttKey : next.cqttFunction;
      const max = e.criteria
        .filter((c) => (c.group === "A") === key)
        .reduce((s, c) => s + c.weight * 5, 0);
      if (value !== undefined && value > max + 0.00001)
        throw new Error("Điểm nhóm vượt tỷ trọng đã giao.");
    }
  if (role === "council") {
    if (patch.criteria) {
      const complete = next.criteria.length > 0 && next.criteria.every(c => c.council !== undefined);
      next.councilScore = complete ? allocatedTotal(next.criteria)! : undefined;
      next.ki = complete ? councilAutoKi(next) : undefined;
      next.councilReviewed = !!e.councilReviewed && complete && !next.criteria.some((c, i) => c.council !== e.criteria[i]!.council);
    } else {
      if (!next.councilTaskScored || next.councilScore !== e.councilScore) {
        next.criteria = allocateCouncilScores(next.criteria, next.councilScore);
        next.councilTaskScored = false;
      }
      next.councilReviewed = !!e.councilReviewed && !!next.ki;
    }
    const complianceChanged = (["locationCompliance", "laborCompliance", "cultureCompliance"] as const)
      .some(key => key in patch && next[key] !== e[key]);
    if (complianceChanged) {
      next.ki = councilAutoKi(next);
      if (next.councilTaskScored) {
        next.councilReviewed = false;
        next.councilSummaryCreated = false;
      }
    }
  }
  return record(e, next, role, "Lưu nháp", patch.note ?? patch.responseNote ?? "", at);
}
/**
 * Đưa hồ sơ vào bước `key` theo cấu hình luồng duyệt, khởi tạo dữ liệu còn thiếu khi bỏ qua bước
 * (vd. tắt CQTT → CQTT kế thừa điểm tự đánh giá).
 */
export function enterStage(e: Evaluation, key: StageKey): Evaluation {
  const withScore = (x: Evaluation): Evaluation => {
    if (x.councilScore !== undefined && x.ki) return x;
    const score = cqttTotal(x) ?? Math.round(totalScore(x.criteria) * 100) / 100;
    return { ...x, councilScore: score, ki: rating(score).ki, criteria: allocateCouncilScores(x.criteria, score) };
  };
  const approved = (x: Evaluation): Evaluation =>
    x.approvedScore !== undefined ? x : { ...x, approvedScore: x.councilScore, approvedKi: x.ki };
  switch (key) {
    case "office":
      return { ...e, step: "office" };
    case "support":
      return { ...e, step: "support", supportOpinions: [] };
    case "cqtt":
      return { ...e, step: "cqtt", note: "" };
    case "council": {
      const score = cqttTotal(e) ?? Math.round(totalScore(e.criteria) * 100) / 100;
      return { ...e, step: "council", councilScore: score, ki: rating(score).ki, criteria: allocateCouncilScores(e.criteria, score) };
    }
    case "ceo":
      return { ...withScore(e), step: "ceo" };
    case "dispatch":
      return { ...approved(withScore(e)), step: "approved" };
    case "sign":
      return { ...approved(withScore(e)), step: "sign" };
    default:
      return { ...e, step: "self" };
  }
}
/** Trả hồ sơ từ bước `from` về bước đích đã cấu hình, bắt buộc lý do; dữ liệu đã chấm được giữ để tham chiếu. */
/** Chuyển hồ sơ sang bước bật kế tiếp sau nút `from` theo cấu hình (có thể là bước tùy chỉnh). */
export function advance(e: Evaluation, from: FlowNode): Evaluation {
  const anchor = from.kind === "custom" ? e.customAfter : from.key;
  const node = nextNode(e.block, from, anchor);
  const base: Evaluation = { ...e, customStageId: undefined, customAfter: undefined };
  if (node.kind === "fixed") return enterStage(base, node.key);
  const cs = customStageOf(e.block, node.id)!;
  return { ...base, step: "custom", customStageId: node.id, customAfter: cs.after, note: "" };
}
function returnTo(e: Evaluation, role: PreviewRole, from: StageKey | "custom", chosen: StageKey | undefined, reason: string, at: string): Evaluation {
  const allowed = from === "custom" ? (customStageOf(e.block, e.customStageId)?.returnTo ?? []) : returnTargets(e.block, from);
  const target = chosen ? (allowed.includes(chosen) ? chosen : null) : (allowed[0] ?? null);
  if (!target) throw new Error("Luồng duyệt của khối không cho phép trả về ở bước này.");
  if (!reason) throw new Error("Vui lòng nhập lý do trả về.");
  const step: Step = target === "self" ? "self" : target === "office" ? "office" : target === "cqtt" ? "cqtt" : "council";
  const { response: _r, responseNote: _n, responseBaseline: _b, ...rest } = e;
  const next: Evaluation = { ...rest, step, customStageId: undefined, customAfter: undefined, note: reason, officeReturnPending: (from === "office" || from === "support") && target === "self", ...(target === "self" || target === "office" ? { councilSummaryCreated: false } : {}), councilConfirmed: undefined, councilConfirmations: undefined, councilAdjustRequest: undefined };
  return record(e, next, role, `Trả về ${handlerFor(e.block, target)}`, reason, at);
}
export function transition(
  e: Evaluation,
  role: PreviewRole,
  action: Action,
  patch: Draft,
  at: string,
): Evaluation {
  const strategyOfficeAction = role === "strategy" && e.block === "Khối Đơn vị" && e.step === "office";
  if (roleOf(e) !== role && !strategyOfficeAction && !(e.step === "support" && isSupportMemberOf(e.block, role) && action === "return"))
    throw new Error("Vai trò không được thực hiện bước này.");
  const reason = (patch.note ?? e.note ?? "").trim();
  const requireReason = () => {
    if (!reason) throw new Error("Vui lòng nhập lý do yêu cầu điều chỉnh.");
  };
  let next = e;
  if (e.step === "self") {
    if (action !== "submit") throw new Error("Thao tác không hợp lệ.");
    if (patch.criteria) next = saveDraft(e, role, { criteria: patch.criteria }, at);
    if (
      !scoresComplete(next.criteria) ||
      Math.abs(next.criteria.reduce((s, c) => s + c.weight, 0) - 1) > 0.00001 ||
      next.criteria.some((c) => !c.result.trim())
    )
      throw new Error("Nhập đủ kết quả, điểm 1–5 và tổng tỷ trọng 100%.");
    next = { ...advance(next, { kind: "fixed", key: "self" }), selfSubmittedAt: at, officeReturnPending: false };
  } else if (e.step === "office") {
    // Văn phòng thẩm định xong → Tổ giúp việc đang đánh giá.
    // Văn phòng thẩm định xong → bước bật kế tiếp (mặc định Tổ giúp việc).
    if (action === "finish") {
      if (role !== "strategy" || e.block !== "Khối Đơn vị") throw new Error("Chỉ Ban Chiến lược được hoàn thành thẩm định phiếu Khối Đơn vị.");
      const reviewed = patch.criteria ? saveDraft(e, role, { criteria: patch.criteria }, at) : e;
      if (reviewed.criteria.some((c) => c.unitSection !== "F" && c.cqtt === undefined)) throw new Error(`${e.id}: chưa chấm đủ điểm BCL cho các KPI.`);
      const bclScore = unitScoreTotal(reviewed.criteria, "cqtt");
      return record(e, { ...reviewed, officeSummarized: true, councilScore: bclScore, ki: rating(bclScore).ki }, role, "Hoàn thành TĐ", "Ban Chiến lược đã hoàn thành thẩm định.", at);
    }
    if (action === "sign_letter") return record(e, e, role, "Trình ký công văn", "", at);
    if (action === "send") return record(e, advance(e, { kind: "fixed", key: "office" }), role, isStageEnabled(e.block, "support") ? "Gửi tổ giúp việc" : "Gửi đánh giá", "", at);
    else if (action === "return") return returnTo(e, role, "office", patch.returnStage, reason, at);
    else throw new Error("Thao tác không hợp lệ.");
  } else if (e.step === "support") {
    // Văn phòng (đại diện Tổ giúp việc) tổng hợp và gửi CQTT; mọi bộ phận được gửi điều chỉnh CQ/CQĐV.
    if (action === "finish") {
      if (role !== "support_office") throw new Error("Chỉ Văn phòng Tổ giúp việc được hoàn thành thẩm định.");
      next = { ...e, supportReviewed: true, supportSummarized: true };
      return record(e, next, role, "Hoàn thành TĐ", "Văn phòng Tổ giúp việc đã hoàn thành thẩm định.", at);
    }
    if (action === "send") {
      if (role !== "support_office" || !e.supportReviewed) throw new Error("Phiếu chưa hoàn thành thẩm định.");
      if (!e.supportSummarized) throw new Error("Phiếu chưa được tổng hợp đánh giá.");
      next = advance(e, { kind: "fixed", key: "support" });
    }
    else if (action === "return") return returnTo(e, role, "support", patch.returnStage, reason, at);
    else throw new Error("Thao tác không hợp lệ.");
  } else if (e.step === "cqtt" || (e.step === "cqtt_report" && action === "request")) {
    // Gửi điều chỉnh được thực hiện ở màn Tổng hợp đánh giá, kể cả phiếu đã Hoàn tất đánh giá.
    if (!["request", "finish"].includes(action)) throw new Error("Thao tác không hợp lệ.");
    // Hoàn tất đánh giá: đủ điểm từng công việc (tổng hợp sau) hoặc đã có điểm nhóm CQTT.
    if (cqttTotal(e) === null && !(action === "finish" && cqttTasksComplete(e)))
      throw new Error("Nhập đủ điểm QLTT đánh giá (1-5) cho tất cả công việc trước khi chuyển bước.");
    const cqttTarget = resolveReturn(e.block, "cqtt", patch.returnStage);
    if (action === "request" && !cqttTarget)
      throw new Error("Luồng duyệt của khối không cho phép CQTT trả về.");
    if (action === "request") requireReason();
    if (action === "request" && cqttTarget !== "self") return returnTo(e, role, "cqtt", cqttTarget!, reason, at);
    next =
      action === "request"
        ? (({ response: _response, responseNote: _responseNote, ...rest }) => ({
            ...rest,
            step: "response" as const,
            note: reason,
            responseBaseline: e.criteria.map((c) => ({ ...c, target: { ...c.target } })),
          }))(e)
        : { ...e, step: "cqtt_report", note: reason };
  } else if (e.step === "response" && action === "respond") {
    next = saveDraft(e, role, patch, at);
    if (next.response === "Bảo lưu") {
      // Bảo lưu: CQTT ghi nhận, giữ nguyên dữ liệu cá nhân và điểm CQTT → Tổng hợp báo cáo.
      if (!next.responseNote?.trim()) throw new Error("Vui lòng nhập lý do bảo lưu.");
      next = {
        ...next,
        criteria: e.responseBaseline ?? e.criteria,
        responseBaseline: undefined,
        step: "cqtt_report",
      };
    } else if (next.response === "Tiếp thu") {
      validateResponseScores(e, next.criteria);
      // Tiếp thu: Khối Cơ quan gửi lại Tổ giúp việc; các khối khác gửi CQTT rà soát lại.
      if (
        !scoresComplete(next.criteria, true) ||
        Math.abs(next.criteria.reduce((s, c) => s + c.weight, 0) - 1) > 0.00001 ||
        next.criteria.some((c) => !c.result.trim())
      )
        throw new Error("Nhập đủ kết quả, điểm 1–5 và tổng tỷ trọng 100% trước khi gửi lại CQTT.");
      next = {
        ...next,
        responseBaseline: undefined,
        step: e.block === "Khối Cơ quan" ? "support" : "cqtt",
        ...(e.block === "Khối Cơ quan" ? { supportOpinions: [], officeBatchId: undefined } : {}),
      };
    } else throw new Error("Chọn Tiếp thu hoặc Bảo lưu.");
    return record(
      e,
      next,
      role,
      next.response === "Bảo lưu" ? "Bảo lưu" : "Tiếp thu",
      next.responseNote?.trim() ?? "",
      at,
    );
  } else if (e.step === "cqtt_report" && action === "send") {
    const score = cqttTotal(e);
    if (score === null) throw new Error("Chưa tổng hợp đánh giá CQTT.");
    if (score < 1 || score > 5) throw new Error("Điểm CQTT phải từ 1–5.");
    next = advance(e, { kind: "fixed", key: "cqtt" });
  } else if (["council", "council_adjust"].includes(e.step) && action === "return") {
    return returnTo(e, role, "council", patch.returnStage, reason, at);
  } else if (["council", "council_adjust"].includes(e.step) && action === "finish") {
    if (!e.criteria.length || e.criteria.some(c => c.council === undefined || !Number.isFinite(c.council) || c.council < 1 || c.council > 5))
      throw new Error("Nhập đủ điểm QLTT đánh giá từ 1 đến 5 cho từng công việc trước khi hoàn tất.");
    if (kiError(e)) throw new Error(kiError(e));
    return record(e, { ...e, councilReviewed: true }, role, "Hoàn tất đánh giá", "Chờ tổng hợp KI từ danh sách CQTT đã đánh giá.", at);
  } else if (["council", "council_adjust"].includes(e.step) && action === "submit") {
    if (e.councilTaskScored && (!e.councilReviewed || !e.councilSummaryCreated)) throw new Error("Hãy hoàn tất đánh giá và tổng hợp KI từ danh sách CQTT đã đánh giá trước khi trình GĐ.");
    if (needsCouncilConfirm(e)) throw new Error(`${e.id}: chờ ${councilConfirmers(e.block).map((r) => ROLES[r]).join(", ")} xác nhận Tổng hợp KI trước khi trình ký GĐ.`);
    if (kiError(e)) throw new Error(kiError(e));
    if (!e.locationCompliance || !e.laborCompliance)
      throw new Error("Vui lòng xác nhận đánh giá tuân thủ.");
    next = { ...advance({ ...e, councilReviewed: true, criteria: e.councilTaskScored ? e.criteria : allocateCouncilScores(e.criteria, e.councilScore) }, { kind: "fixed", key: "council" }), submittedForSignatureAt: at, directorSigningStatus: "pending", directorSigningId: `${e.id}-${at}` };
  } else if (e.step === "ceo") {
    if (action !== "approve" && action !== "return") throw new Error("Chờ kết quả từ luồng trình ký GĐ.");
    return receiveDirectorSigningResult(e, action === "approve" ? "approved" : "returned", reason, at);
  } else if (e.step === "approved" && action === "send") next = { ...e, step: "dispatch" };
  else if (e.step === "dispatch" && action === "send") next = advance(e, { kind: "fixed", key: "dispatch" });
  else if (e.step === "custom" && action === "send") {
    const cs = customStageOf(e.block, e.customStageId);
    next = advance(e, { kind: "custom", id: e.customStageId ?? "" });
    return record(e, next, role, `Duyệt — ${cs?.name ?? "Bước bổ sung"}`, (patch.note ?? "").trim(), at);
  } else if (e.step === "custom" && action === "return") return returnTo(e, role, "custom", patch.returnStage, reason, at);
  else if (e.step === "sign" && action === "sign")
    next = { ...e, step: "done", submittedForSignatureAt: at };
  else throw new Error("Thao tác không hợp lệ ở trạng thái hiện tại.");
  // CQTT gửi điều chỉnh: lịch sử ghi đích danh cá nhân đánh giá nhận yêu cầu.
  if (action === "request" && next.step === "response")
    return record(e, next, role, "Gửi điều chỉnh cho CQĐV/CQ", `Gửi đến: ${e.owner}${e.employeeId ? ` (${e.employeeId})` : ""} · ${e.unit} — Lý do: ${reason}`, at);
  return record(e, next, role, action, patch.responseNote ?? reason, at);
}
/** Signing adapter: call only after receiving an authenticated signing result. */
export function receiveDirectorSigningResult(e: Evaluation, outcome: "approved" | "returned", reason: string, at: string, requestId = e.directorSigningId): Evaluation {
  if (e.step !== "ceo" || requestId !== e.directorSigningId) throw new Error("Hồ sơ không còn chờ kết quả trình ký này.");
  if (outcome === "returned" && !reason.trim()) throw new Error("Vui lòng nhập lý do GĐ trả lại.");
  if (outcome === "approved" && kiError(e)) throw new Error(kiError(e));
  const next: Evaluation = outcome === "approved"
    ? { ...e, step: "done", directorSigningStatus: "approved", approvedScore: e.councilScore, approvedKi: e.ki }
    : { ...e, step: "council", directorSigningStatus: "returned", councilReviewed: false, councilSummaryCreated: false, councilConfirmed: undefined, councilConfirmations: undefined, councilAdjustRequest: undefined, note: reason.trim(), approvedScore: undefined, approvedKi: undefined };
  return record(e, next, "ceo", outcome === "approved" && e.block === "Khối Đơn vị" ? "Đã trình ký" : outcome === "approved" ? "GĐ phê duyệt trình ký" : "GĐ trả lại trình ký", reason.trim(), at);
}

/** Bộ phận Tổ giúp việc đang đánh giá (không bắt buộc); gửi lại sẽ thay ý kiến trước của bộ phận đó. */
export function supportComment(e: Evaluation, role: PreviewRole, note: string, at: string, actorName?: string): Evaluation {
  if (e.step !== "support" || !isSupportCommenterOf(e.block, role)) throw new Error("Chỉ bộ phận Tổ giúp việc đang đánh giá khi phiếu ở bước Tổ giúp việc.");
  const text = note.trim();
  if (!text) throw new Error("Vui lòng nhập nội dung ý kiến.");
  const dept = SUPPORT_TEAM.find((m) => m.role === role)?.name ?? ROLES[role];
  const prev = supportOpinionOf(e, role);
  const opinions = [...(e.supportOpinions ?? []).filter((o) => o.role !== role), { role, dept, note: text, at, ...(actorName ? { actorName } : {}), ...(prev?.confirmed ? { confirmed: true } : {}) }];
  return record(e, { ...e, supportOpinions: opinions }, role, `Cho ý kiến — ${dept}`, text, at);
}
/** Bộ phận Tổ giúp việc xác nhận đánh giá (kèm ý kiến nếu có). */
export function supportConfirm(e: Evaluation, role: PreviewRole, note: string, at: string, actorName?: string): Evaluation {
  if (e.step !== "support" || !isSupportCommenterOf(e.block, role)) throw new Error("Chỉ bộ phận Tổ giúp việc xác nhận khi phiếu ở bước Tổ giúp việc.");
  const dept = SUPPORT_TEAM.find((m) => m.role === role)?.name ?? ROLES[role];
  const text = note.trim() || supportOpinionOf(e, role)?.note || "";
  const opinions = [...(e.supportOpinions ?? []).filter((o) => o.role !== role), { role, dept, note: text, at, confirmed: true, ...(actorName ? { actorName } : {}) }];
  return record(e, { ...e, supportOpinions: opinions }, role, `Xác nhận đánh giá — ${dept}`, text, at);
}
/**
 * Ý kiến xử lý (tính năng chung): mọi vai trò cho ý kiến trên phiếu ở bất kỳ bước nào; ghi vào lịch sử.
 * Bộ phận Tổ giúp việc ở bước Tổ giúp việc: ý kiến đồng thời ghi nhận vào khung Ý kiến Tổ giúp việc.
 */
export function addComment(e: Evaluation, role: PreviewRole, note: string, at: string, actorName?: string): Evaluation {
  if (e.step === "support" && isSupportCommenterOf(e.block, role)) return supportComment(e, role, note, at, actorName);
  const text = note.trim();
  if (!text) throw new Error("Vui lòng nhập nội dung ý kiến.");
  return record(e, e, role, "Ý kiến", text, at);
}
export const supportOpinionOf = (e: Evaluation, role: PreviewRole) => e.supportOpinions?.find((o) => o.role === role);
export function forwardOfficeBatch(
  evaluations: Evaluation[],
  role: PreviewRole,
  ids: string[],
  drafts: Record<string, Draft>,
  at: string,
): Evaluation[] {
  if (role !== "support_office") throw new Error("Chỉ Văn phòng (đại diện Tổ giúp việc) được tổng hợp gửi CQTT.");
  const selectedIds = new Set(ids);
  if (!selectedIds.size) throw new Error("Không có phiếu ở bước Tổ giúp việc để gửi CQTT.");
  const selected = evaluations.filter((e) => selectedIds.has(e.id));
  // Văn phòng đại diện Tổ giúp việc: tổng hợp các phiếu ở bước Tổ giúp việc và gửi CQTT.
  if (selected.length !== selectedIds.size || selected.some((e) => e.step !== "support"))
    throw new Error("Danh sách đã thay đổi. Chỉ gửi các phiếu đang ở bước Tổ giúp việc.");
  if (selected.some((e) => !e.supportReviewed))
    throw new Error("Cần bấm Hoàn thành TĐ cho tất cả phiếu trước khi gửi CQTT.");
  if (selected.some((e) => !e.supportSummarized))
    throw new Error("Cần bấm Tổng hợp đánh giá cho tất cả phiếu trước khi gửi CQTT.");
  const hasRequiredSupportConfirmation = (e: Evaluation, role: PreviewRole) =>
    e.supportOpinions?.some((opinion) =>
      opinion.confirmed && (opinion.role === role || (role === "strategy" && opinion.role === "support_strategy")),
    );
  if (selected.some((e) => REQUIRED_SUPPORT_OPINIONS.some((role) => !hasRequiredSupportConfirmation(e, role))))
    throw new Error("Chưa đủ ý kiến xác nhận của Cơ quan Chính trị, Tổ chức Nhân lực và Ban Chiến lược.");
  const scope = selected[0]!;
  if (selected.some((e) => e.period !== scope.period))
    throw new Error("Mỗi lần gửi phải cùng kỳ đánh giá.");
  const forwarded = new Map(
    selected.map((e) => {
      const draft = drafts[e.id];
      const saved = draft && Object.keys(draft).length ? saveDraft(e, role, draft, at) : e;
      return [e.id, { ...transition(saved, role, "send", {}, at), officeBatchId: `${e.period}|${e.block}|${at}` }] as const;
    }),
  );
  return evaluations.map((e) => forwarded.get(e.id) ?? e);
}
const base: Criterion[] = [
  {
    group: "A",
    goal: "Triển khai nền tảng vOffice cho 5 đơn vị thành viên",
    kpi: "Số đơn vị go-live",
    unit: "Đơn vị",
    weight: 0.1,
    target: { t: "3", b: "5", s: "6" },
    result: "6 đơn vị",
    self: 5,
  },
  {
    group: "A",
    goal: "Chuyển đổi số quy trình giao nhiệm vụ",
    kpi: "% quy trình số hoá",
    unit: "%",
    weight: 0.1,
    target: { t: "70", b: "85", s: "95" },
    result: "88%",
    self: 5,
  },
  {
    group: "B-I",
    goal: "Đảm bảo SLA hỗ trợ người dùng",
    kpi: "Tỷ lệ ticket đúng SLA",
    unit: "%",
    weight: 0.15,
    target: { t: "90", b: "95", s: "98" },
    result: "96,4%",
    self: 4,
  },
  {
    group: "B-I",
    goal: "Tối ưu chi phí vận hành",
    kpi: "Chi phí giảm so với KH",
    unit: "%",
    weight: 0.15,
    target: { t: "3", b: "5", s: "8" },
    result: "4,1%",
    self: 3,
  },
  {
    group: "B-I",
    goal: "Đào tạo nội bộ",
    kpi: "Giờ đào tạo / CBNV",
    unit: "Giờ",
    weight: 0.15,
    target: { t: "16", b: "24", s: "32" },
    result: "22",
    self: 3,
  },
  {
    group: "B-II",
    goal: "Tuân thủ an toàn thông tin",
    kpi: "Số sự cố ATTT",
    unit: "Sự cố",
    weight: 0.15,
    target: { t: "1", b: "0", s: "0" },
    result: "0",
    self: 4,
  },
  {
    group: "B-II",
    goal: "Kiểm soát tài chính",
    kpi: "Sai lệch quyết toán",
    unit: "%",
    weight: 0.1,
    target: { t: "2", b: "1", s: "0,5" },
    result: "0,9%",
    self: 3,
  },
  {
    group: "B-II",
    goal: "Kiểm soát pháp chế",
    kpi: "Văn bản bị trả lại",
    unit: "Văn bản",
    weight: 0.1,
    target: { t: "3", b: "1", s: "0" },
    result: "1",
    self: 4,
  },
];

// Nhiệm vụ mẫu bổ sung theo format Sheet Chốt_Đánh giá TGD_Q2.26.
// Gắn trực tiếp vào phiếu Khối Đơn vị để không bị chuyển vào mục “Đã loại”.
const unitDemoCriteria: Criterion[] = [
  { group: "A", goal: "Triển khai hệ thống báo cáo quản trị", kpi: "Số báo cáo tự động hóa", method: "Đối chiếu danh sách báo cáo đã đưa vào sử dụng trên hệ thống quản trị.", unit: "Báo cáo", weight: 0.05, assignedTarget: "8", target: { t: "6", b: "8", s: "10" }, result: "9 báo cáo", self: 4 },
  { group: "A", goal: "Hoàn thành sáng kiến chuyển đổi số trọng điểm", kpi: "Tỷ lệ hoàn thành sáng kiến", method: "Tổng hợp biên bản nghiệm thu và tiến độ thực hiện các sáng kiến được giao trong quý.", unit: "%", weight: 0.05, assignedTarget: "90%", target: { t: "80", b: "90", s: "100" }, result: "92%", self: 4 },
  { group: "B-I", goal: "Cải thiện thời gian xử lý yêu cầu nội bộ", kpi: "Thời gian xử lý bình quân", method: "Tính thời gian bình quân từ lúc tiếp nhận đến lúc hoàn tất yêu cầu trên VOffice.", unit: "Giờ", weight: 0.1, assignedTarget: "24", target: { t: "36", b: "24", s: "12" }, result: "20", self: 4 },
  { group: "B-I", goal: "Nâng cao chất lượng dịch vụ hỗ trợ", kpi: "Tỷ lệ hài lòng người dùng", method: "Tổng hợp kết quả khảo sát sau khi hoàn tất yêu cầu hỗ trợ trong quý.", unit: "%", weight: 0.1, assignedTarget: "90%", target: { t: "85", b: "90", s: "95" }, result: "93%", self: 4 },
  { group: "B-I", goal: "Hoàn thành kế hoạch nâng cấp hạ tầng", kpi: "Tỷ lệ hạng mục hoàn thành", method: "Đối chiếu kế hoạch được phê duyệt với biên bản nghiệm thu từng hạng mục.", unit: "%", weight: 0.1, assignedTarget: "100%", target: { t: "90", b: "95", s: "100" }, result: "100%", self: 5 },
  { group: "B-II", goal: "Kiểm soát rủi ro an toàn thông tin", kpi: "Tỷ lệ khắc phục cảnh báo đúng hạn", method: "Tổng hợp nhật ký xử lý cảnh báo và đối chiếu thời hạn khắc phục theo quy định ATTT.", unit: "%", weight: 0.04, assignedTarget: "95%", target: { t: "90", b: "95", s: "100" }, result: "97%", self: 4 },
  { group: "B-II", goal: "Thực hiện kiểm tra tuân thủ định kỳ", kpi: "Số đợt kiểm tra", method: "Đếm số biên bản kiểm tra tuân thủ đã hoàn thành và được lưu trên hệ thống.", unit: "Đợt", weight: 0.04, assignedTarget: "3", target: { t: "2", b: "3", s: "4" }, result: "3", self: 4 },
  // Dữ liệu mẫu theo từng tiểu mục của sheet Chốt_Đánh giá TGD_Q2.26.
  { group: "B-I", unitSection: "B", unitSubsection: "B-I", goal: "Tăng trưởng doanh thu dịch vụ", kpi: "Doanh thu thực hiện", method: "Đối chiếu doanh thu thực hiện với kế hoạch quý.", unit: "Tỷ đồng", weight: 0.065, assignedTarget: "84,083", target: { t: "80,000", b: "84,083", s: "90,000" }, result: "86,200", self: 4 },
  { group: "B-II", unitSection: "B", unitSubsection: "B-II", goal: "Cải thiện lợi nhuận trước thuế", kpi: "Lợi nhuận trước thuế", method: "Tổng hợp báo cáo tài chính quý đã được phê duyệt.", unit: "Tỷ đồng", weight: 0.065, assignedTarget: "12,000", target: { t: "10,000", b: "12,000", s: "14,000" }, result: "12,600", self: 4 },
  { group: "B-II", unitSection: "B", unitSubsection: "B-III", goal: "Kiểm soát dòng tiền", kpi: "Dòng tiền thuần từ hoạt động kinh doanh", method: "Đối chiếu báo cáo lưu chuyển tiền tệ theo quý.", unit: "Tỷ đồng", weight: 0.065, assignedTarget: "6,000", target: { t: "5,000", b: "6,000", s: "7,000" }, result: "6,300", self: 4 },
  { group: "B-I", unitSection: "C", unitSubsection: "C-I", goal: "Mở rộng quy mô khách hàng", kpi: "Số khách hàng mới", method: "Đếm số hợp đồng khách hàng mới phát sinh trong quý.", unit: "Khách hàng", weight: 0.065, assignedTarget: "120", target: { t: "100", b: "120", s: "140" }, result: "128", self: 4 },
  { group: "B-I", unitSection: "C", unitSubsection: "C-II", goal: "Nâng cao chất lượng khách hàng", kpi: "Tỷ lệ khách hàng duy trì dịch vụ", method: "Đối chiếu danh sách khách hàng duy trì dịch vụ cuối kỳ.", unit: "%", weight: 0.065, assignedTarget: "95%", target: { t: "90", b: "95", s: "98" }, result: "96%", self: 4 },
  { group: "B-I", unitSection: "C", unitSubsection: "C-III", goal: "Cải thiện chất lượng dịch vụ", kpi: "Điểm hài lòng khách hàng", method: "Tổng hợp kết quả khảo sát khách hàng sau cung cấp dịch vụ.", unit: "Điểm", weight: 0.065, assignedTarget: "4,5", target: { t: "4,0", b: "4,5", s: "4,8" }, result: "4,6", self: 4 },
  { group: "B-II", unitSection: "D", unitSubsection: "D-II", goal: "Rút ngắn thời gian xử lý quy trình", kpi: "Thời gian xử lý bình quân", method: "Tính thời gian từ lúc tiếp nhận đến lúc hoàn tất hồ sơ.", unit: "Giờ", weight: 0.065, assignedTarget: "24", target: { t: "36", b: "24", s: "12" }, result: "20", self: 4 },
  { group: "B-I", unitSection: "E", unitSubsection: "E-I", goal: "Gìn giữ nhân tài", kpi: "Tỷ lệ nhân sự chủ chốt được duy trì", method: "Đối chiếu danh sách nhân sự chủ chốt đầu kỳ và cuối kỳ.", unit: "%", weight: 0.065, assignedTarget: "95%", target: { t: "90", b: "95", s: "100" }, result: "97%", self: 4 },
  // Bổ sung các nhiệm vụ còn thiếu để dữ liệu mẫu Khối Đơn vị đủ 100% tỷ trọng.
  { group: "A", unitSection: "A", goal: "Triển khai sáng kiến trọng điểm của đơn vị", kpi: "Tỷ lệ hoàn thành sáng kiến trọng điểm", method: "Đối chiếu kế hoạch và biên bản nghiệm thu sáng kiến trong quý.", unit: "%", weight: 0.1, assignedTarget: "100%", target: { t: "80", b: "100", s: "110" }, result: "100%", self: 5 },
  { group: "B-I", unitSection: "B", unitSubsection: "B-III", goal: "Tối ưu chi phí hoạt động", kpi: "Mức tiết giảm chi phí", method: "Đối chiếu chi phí thực tế với dự toán được phê duyệt.", unit: "%", weight: 0.1, assignedTarget: "5%", target: { t: "3", b: "5", s: "7" }, result: "5%", self: 5 },
  { group: "B-I", unitSection: "C", unitSubsection: "C-III", goal: "Nâng cao trải nghiệm khách hàng", kpi: "Điểm trải nghiệm khách hàng", method: "Tổng hợp kết quả khảo sát trải nghiệm khách hàng cuối quý.", unit: "Điểm", weight: 0.1, assignedTarget: "4,5", target: { t: "4,0", b: "4,5", s: "4,8" }, result: "4,6", self: 5 },
  { group: "B-II", unitSection: "D", unitSubsection: "D-II", goal: "Chuẩn hóa quy trình nội bộ", kpi: "Tỷ lệ quy trình được chuẩn hóa", method: "Đối chiếu danh mục quy trình đã ban hành và cập nhật trong quý.", unit: "%", weight: 0.04, assignedTarget: "95%", target: { t: "90", b: "95", s: "100" }, result: "95%", self: 5 },
  { group: "B-I", unitSection: "E", unitSubsection: "E-I", goal: "Phát triển năng lực nhân sự", kpi: "Tỷ lệ hoàn thành đào tạo", method: "Đối chiếu kế hoạch đào tạo với danh sách nhân sự hoàn thành.", unit: "%", weight: 0.04, assignedTarget: "95%", target: { t: "90", b: "95", s: "100" }, result: "95%", self: 5 },
];
/** Bộ dữ liệu mẫu theo template CQĐV, chỉ gồm các nhiệm vụ có nhóm Đơn vị hợp lệ. */
export const UNIT_TEMPLATE_CRITERIA: Criterion[] = unitDemoCriteria
  .filter((criterion) => criterion.unitSection || criterion.group === "A")
  .map((criterion) => ({ ...criterion, unitSection: criterion.unitSection ?? (criterion.group === "A" ? "A" : undefined) }));

const units: [string, Evaluation["block"], Step, string][] = [
  ["Tổng công ty Giải pháp doanh nghiệp Viettel", "Khối Đơn vị", "ceo", "Đinh Ngọc Tuấn"],
  ["Ban Chiến lược Tập đoàn", "Khối Cơ quan", "council", "Phạm Hoàng Giang"],
  ["Trung tâm Công nghệ thông tin", "Khối Đơn vị", "cqtt", "Lê Minh Châu"],
  ["Văn phòng Tập đoàn", "Khối Cơ quan", "self", "Nguyễn Thu Hà"],
  ["Ban Tài chính", "Khối Cơ quan", "office", "Trần Quốc Bảo"],
  ["Tổng công ty Viễn thông Viettel", "Khối Đơn vị", "done", "Vũ Đức Anh"],
  ["Ban Tổ chức lao động", "Khối Cơ quan", "done", "Hoàng Lan Phương"],
  ["Tổng công ty Mạng lưới Viettel", "Khối Đơn vị", "cqtt", "Đỗ Văn Khoa"],
];

export const EVALUATIONS: Evaluation[] = units.map(([unit, block, step, owner], i) => ({
  id: `DG-2026-Q3-${String(i + 1).padStart(3, "0")}`,
  unit,
  block,
  period: "Quý III/2026",
  owner,
  step,
  deadline: `${String(10 + i).padStart(2, "0")}/11/2026`,
  updated: `${String(20 + (i % 9)).padStart(2, "0")}/10/2026 1${i % 6}:0${i}:12`,
  employeeId: String(91599 + i),
  jobTitle: "Chỉ huy cơ quan/đơn vị",
  location: "Hà Nội",
  assignmentRef: `GNV-2026-Q3-${String(i + 1).padStart(3, "0")}`,
  cqttKey: ["self", "office", "cqtt"].includes(step) ? undefined : 0.9,
  cqttFunction: ["self", "office", "cqtt"].includes(step) ? undefined : 3.2,
  councilScore: ["council", "ceo", "done"].includes(step) ? 4.1 : undefined,
  ki: ["council", "ceo", "done"].includes(step) ? "A" : undefined,
  locationCompliance: "Tuân thủ",
  laborCompliance: "Tuân thủ",
  cultureCompliance: "Tuân thủ",
  approvedScore: step === "done" ? 4.1 : undefined,
  approvedKi: step === "done" ? "A" : undefined,
  history: [],
  criteria: allocateCouncilScores(
    (block === "Khối Đơn vị" ? UNIT_TEMPLATE_CRITERIA : base).map((c, j) => ({
      ...c,
      assignedTarget: c.assignedTarget ?? c.target.t,
      unitSection: c.unitSection ?? defaultUnitSection(c),
      unitSubsection: c.unitSubsection ?? defaultUnitSubsection({ ...c, unitSection: c.unitSection ?? defaultUnitSection(c) }),
      weight: block === "Khối Đơn vị" ? (c.unitSection ? c.weight : c.group === "A" ? 0.05 : c.group === "B-I" ? 0.1 : 0.04) : c.weight,
      // Sample task dates for the Q3 mockup, not live task-screen data.
      startDate: `2026-07-${String(1 + j * 2).padStart(2, "0")}`,
      endDate: `2026-09-${String(20 + j).padStart(2, "0")}`,
      self: Math.max(1, Math.min(5, c.self - ((i + j) % 3 === 0 ? 1 : 0))),
    })),
    ["council", "ceo", "done"].includes(step) ? 4.1 : undefined,
  ),
}));

// Hồ sơ mẫu đã được CQTT gửi về để cá nhân tiếp thu/bảo lưu.
EVALUATIONS.push({
  ...EVALUATIONS[3]!,
  id: "DG-2026-Q3-009",
  step: "response",
  assignmentRef: "GNV-2026-Q3-009",
  evaluationDate: "2026-11-01",
  deadline: "20/11/2026",
  updated: "01/11/2026 14:50:00",
  cqttKey: 0.8,
  cqttFunction: 2.5,
  proposedKi: "B",
  note: "Bổ sung số liệu chứng minh kết quả thực hiện và giải trình chênh lệch điểm CQTT so với điểm tự đánh giá.",
  history: [{ at: "01/11/2026 14:50:00", role: "cqtt", action: "request", note: "Bổ sung số liệu chứng minh kết quả thực hiện.", before: JSON.stringify({ step: "cqtt" }), after: JSON.stringify({ step: "response", cqttKey: 0.8, cqttFunction: 2.5 }) }],
});

// Dữ liệu minh họa bổ sung cho hai khối và các bước xử lý.
const extraSamples: [string, string, Evaluation["block"], Step][] = [
  ["Phạm Minh Anh", "Văn phòng Tập đoàn", "Khối Cơ quan", "self"],
  ["Trần Hải Nam", "Tổng công ty Giải pháp doanh nghiệp Viettel", "Khối Đơn vị", "self"],
  ["Nguyễn Thanh Mai", "Ban Tài chính", "Khối Cơ quan", "office"],
  ["Lê Quốc Hưng", "Ban Nhân sự", "Khối Cơ quan", "office"],
  ["Vũ Minh Đức", "Tổng công ty Viễn thông Viettel", "Khối Đơn vị", "office"],
  ["Đặng Thu Trang", "Tổng công ty Mạng lưới Viettel", "Khối Đơn vị", "office"],
  ["Hoàng Anh Tuấn", "Ban Kỹ thuật", "Khối Cơ quan", "cqtt"],
  ["Phan Ngọc Linh", "Trung tâm Công nghệ thông tin", "Khối Đơn vị", "response"],
  ["Ngô Minh Phúc", "Ban Chiến lược", "Khối Cơ quan", "cqtt_report"],
  ["Đỗ Thanh Bình", "Tổng công ty Công nghiệp Công nghệ cao", "Khối Đơn vị", "council"],
  ["Bùi Thu Hương", "Ban Pháp chế", "Khối Cơ quan", "ceo"],
  ["Trịnh Quốc Việt", "Tổng công ty Viễn thông Viettel", "Khối Đơn vị", "council_adjust"],
  ["Dương Khánh An", "Ban Đầu tư", "Khối Cơ quan", "approved"],
  ["Mai Đức Long", "Tổng công ty Mạng lưới Viettel", "Khối Đơn vị", "dispatch"],
  ["Nguyễn Hồng Nhung", "Văn phòng Tập đoàn", "Khối Cơ quan", "sign"],
  ["Trần Việt Hoàng", "Tổng công ty Giải pháp doanh nghiệp Viettel", "Khối Đơn vị", "done"],
];
extraSamples.forEach(([owner, unit, block, step], index) => {
  const sequence = String(index + 10).padStart(3, "0");
  const reviewed = !["self", "office", "cqtt"].includes(step);
  const council = ["council", "ceo", "council_adjust", "approved", "dispatch", "sign", "done"].includes(step);
  const approved = ["approved", "dispatch", "sign", "done"].includes(step);
  const criteria = EVALUATIONS[3]!.criteria.map((c) => ({ ...c, target: { ...c.target } }));
  const note = step === "response" ? "CQTT yêu cầu bổ sung minh chứng và phản hồi về điểm đánh giá." : step === "council_adjust" ? "GĐ yêu cầu CQTT rà soát lại điểm và căn cứ xếp Ki." : "";
  EVALUATIONS.push({
    id: "DG-2026-Q3-" + sequence, owner, unit, block, step,
    period: "Quý III/2026", employeeId: String(92000 + index), jobTitle: "Chỉ huy cơ quan/đơn vị", location: "Hà Nội",
    assignmentRef: "GNV-2026-Q3-" + sequence, evaluationDate: "2026-11-01", deadline: String(20 + index % 9) + "/11/2026", updated: "01/11/2026 14:55:00",
    criteria: allocateCouncilScores(criteria, council ? 4.1 : undefined),
    ...(step !== "self" ? { selfSubmittedAt: "01/11/2026 09:00:00" } : {}),
    ...(!["self", "office"].includes(step) ? { officeBatchId: "Quý III/2026|" + block + "|Mau-bo-sung" } : {}),
    ...(reviewed ? { cqttKey: 0.9, cqttFunction: 3.2, proposedKi: "A" as Ki } : {}),
    ...(council ? { councilScore: 4.1, ki: "A" as Ki } : {}),
    ...(approved ? { approvedScore: 4.1, approvedKi: "A" as Ki } : {}),
    ...(step === "done" ? { submittedForSignatureAt: "01/11/2026 14:00:00" } : {}),
    locationCompliance: "Tuân thủ", laborCompliance: "Tuân thủ", cultureCompliance: "Tuân thủ", note,
    history: [{ at: "01/11/2026 14:55:00", role: stageRole[step], action: "Khởi tạo dữ liệu mẫu", note, before: "{}", after: JSON.stringify({ step }) }],
  });
});

// Phiếu mẫu BCL đã gửi điều chỉnh về CQĐV để kiểm tra bộ lọc “Chờ CQĐV phản hồi”.
const cqdvResponseSamples = [
  ["Nguyễn Hoàng Nam", "Tổng công ty Giải pháp doanh nghiệp Viettel"],
  ["Lê Minh Anh", "Tổng công ty Viễn thông Viettel"],
  ["Phạm Quốc Huy", "Trung tâm Công nghệ thông tin"],
] as const;
cqdvResponseSamples.forEach(([owner, unit], index) => {
  const baseRecord = EVALUATIONS.find((e) => e.block === "Khối Đơn vị") ?? EVALUATIONS[0]!;
  const sequence = String(86 + index).padStart(3, "0");
  EVALUATIONS.push({
    ...baseRecord,
    id: "DG-2026-Q3-" + sequence,
    owner,
    unit,
    block: "Khối Đơn vị",
    step: "self",
    employeeId: String(94000 + index),
    assignmentRef: "GNV-2026-Q3-" + sequence,
    deadline: String(26 + index) + "/11/2026",
    updated: "02/11/2026 10:15:00",
    selfSubmittedAt: "01/11/2026 09:00:00",
    officeReturnPending: true,
    cqttKey: undefined,
    cqttFunction: undefined,
    councilScore: undefined,
    ki: undefined,
    approvedScore: undefined,
    approvedKi: undefined,
    note: "BCL yêu cầu CQĐV phản hồi và cập nhật lại phiếu đánh giá.",
    criteria: baseRecord.criteria.map((criterion) => ({
      ...criterion,
      target: { ...criterion.target },
      // Giữ điểm QLTT đã chấm để CQĐV có dữ liệu tham chiếu khi phản hồi.
      cqtt: criterion.unitSection === "F" ? undefined : Math.max(1, Math.min(5, criterion.self > 1 ? criterion.self - 1 : 1)),
    })),
    history: [{ at: "02/11/2026 10:15:00", role: "strategy", action: "request", note: "BCL yêu cầu CQĐV phản hồi và cập nhật lại phiếu đánh giá.", before: JSON.stringify({ step: "office" }), after: JSON.stringify({ step: "self", officeReturnPending: true }) }],
  });
});

// Tăng số lượng mẫu để thử bảng tổng hợp, tìm kiếm và lọc hai khối.
const SUPPORT_SAMPLE_COUNT = 6;
const summaryUnits = [
  ["Ban Tài chính", "Ban Nhân sự", "Ban Kỹ thuật", "Ban Pháp chế", "Văn phòng Tập đoàn"],
  ["Tổng công ty Viễn thông Viettel", "Tổng công ty Mạng lưới Viettel", "Trung tâm Công nghệ thông tin", "Tổng công ty Giải pháp doanh nghiệp Viettel", "Tổng công ty Công nghiệp Công nghệ cao"],
];
const summaryNames = ["Nguyễn Minh", "Trần Thanh", "Lê Hoàng", "Phạm Ngọc", "Vũ Quốc", "Đỗ Hải", "Bùi Thu", "Hoàng Anh", "Phan Đức", "Đặng Hồng"];
for (let i = 0; i < 60; i++) {
  const blockIndex = i % 2;
  const block: Evaluation["block"] = blockIndex === 0 ? "Khối Cơ quan" : "Khối Đơn vị";
  const pending = i < 40;
  const step: Step = pending ? (i >= 40 - SUPPORT_SAMPLE_COUNT ? "support" : "office") : ["cqtt", "council", "ceo", "done"][Math.floor((i - 40) / 2) % 4] as Step;
  const sequence = String(i + 26).padStart(3, "0");
  const council = ["council", "ceo", "done"].includes(step);
  const baseRecord = EVALUATIONS[3]!;
  EVALUATIONS.push({
    ...baseRecord, id: "DG-2026-Q3-" + sequence,
    owner: summaryNames[i % summaryNames.length] + " " + ["An", "Bình", "Dũng", "Hà", "Linh", "Nam"][Math.floor(i / 10)],
    employeeId: String(93000 + i), unit: summaryUnits[blockIndex]![Math.floor(i / 2) % 5]!, block, step,
    assignmentRef: "GNV-2026-Q3-" + sequence, evaluationDate: "2026-11-01", deadline: String(20 + i % 9) + "/11/2026", updated: "01/11/2026 15:00:00",
    selfSubmittedAt: "01/11/2026 09:00:00",
    criteria: allocateCouncilScores(baseRecord.criteria.map((c) => ({ ...c, target: { ...c.target } })), council ? 4.1 : undefined),
    cqttKey: council ? 0.9 : undefined, cqttFunction: council ? 3.2 : undefined,
    councilScore: council ? 4.1 : undefined, ki: council ? "A" : undefined,
    ...(pending ? {} : { officeBatchId: "Quý III/2026|" + block + "|Dot-mau-" + Math.floor((i - 40) / 4) }),
    ...(step === "done" ? { approvedScore: 4.1, approvedKi: "A" as Ki, submittedForSignatureAt: "01/11/2026 14:00:00" } : {}),
    note: "", history: [],
  });
}

// Đồng bộ các phiếu mẫu Khối Đơn vị được sinh từ bản ghi Khối Cơ quan cũ.
// Nếu không đồng bộ, nhiệm vụ bổ sung sẽ bị hiểu là “Đã loại” trên màn chỉnh sửa.
EVALUATIONS.filter((e) => e.block === "Khối Đơn vị").forEach((e) => {
  const unitGoals = new Set(UNIT_TEMPLATE_CRITERIA.map((criterion) => criterion.goal));
  const existingUnitCriteria = e.criteria.filter((criterion) => unitGoals.has(criterion.goal));
  const existingGoals = new Set(existingUnitCriteria.map((criterion) => criterion.goal));
  const merged = [
    ...existingUnitCriteria,
    ...UNIT_TEMPLATE_CRITERIA.filter((criterion) => !existingGoals.has(criterion.goal)),
  ].map((criterion, index) => ({
    ...criterion,
    assignedTarget: criterion.assignedTarget ?? criterion.target.t,
    unitSection: criterion.unitSection ?? defaultUnitSection(criterion),
    unitSubsection: criterion.unitSubsection ?? defaultUnitSubsection({ ...criterion, unitSection: criterion.unitSection ?? defaultUnitSection(criterion) }),
    weight: criterion.unitSection ? criterion.weight : criterion.group === "A" ? 0.05 : criterion.group === "B-I" ? 0.1 : 0.04,
    startDate: criterion.startDate ?? `2026-07-${String(1 + index * 2).padStart(2, "0")}`,
    endDate: criterion.endDate ?? `2026-09-${String(20 + index).padStart(2, "0")}`,
  }));
  e.criteria = allocateCouncilScores(merged, e.councilScore);
});

// Phiếu mẫu đã được BCL chấm và tổng hợp, dùng để kiểm tra bộ lọc “BCL đã thẩm định”.
const strategyReviewedSamples = [
  ["Nguyễn Thành Công", "Tổng công ty Giải pháp doanh nghiệp Viettel"],
  ["Trần Minh Quân", "Tổng công ty Viễn thông Viettel"],
  ["Lê Quốc Bảo", "Trung tâm Công nghệ thông tin"],
] as const;
strategyReviewedSamples.forEach(([owner, unit], index) => {
  const baseRecord = EVALUATIONS.find((e) => e.block === "Khối Đơn vị" && e.step === "office") ?? EVALUATIONS[0]!;
  const sequence = String(89 + index).padStart(3, "0");
  const criteria = baseRecord.criteria.map((criterion) => ({
    ...criterion,
    target: { ...criterion.target },
    cqtt: criterion.unitSection === "F" ? undefined : Math.max(1, Math.min(5, criterion.self)),
  }));
  const bclScore = unitScoreTotal(criteria, "cqtt");
  EVALUATIONS.push({
    ...baseRecord,
    id: "DG-2026-Q3-" + sequence,
    owner,
    unit,
    block: "Khối Đơn vị",
    step: "office",
    employeeId: String(94100 + index),
    assignmentRef: "GNV-2026-Q3-" + sequence,
    deadline: String(29 + index) + "/11/2026",
    updated: "03/11/2026 16:20:00",
    officeSummarized: true,
    cqttKey: undefined,
    cqttFunction: undefined,
    councilScore: bclScore,
    ki: rating(bclScore).ki,
    criteria,
    note: "BCL đã chấm điểm và tổng hợp đánh giá.",
    history: [{ at: "03/11/2026 16:20:00", role: "strategy", action: "Tổng hợp đánh giá", note: "BCL đã chấm điểm và tổng hợp đánh giá.", before: JSON.stringify({ step: "office" }), after: JSON.stringify({ step: "office", officeSummarized: true }) }],
  });
});

export const getEvaluation = (id: string) => EVALUATIONS.find((e) => e.id === id);

export function cqttBounds(e: Evaluation) {
  const percent = e.cqttAdjustmentPercent ?? 10;
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw new Error("Biên độ điều chỉnh phải từ 0–100%.");
  const self = totalScore(e.criteria);
  return { min: Math.max(1, self * (1 - percent / 100)), max: Math.min(5, self * (1 + percent / 100)) };
}
export const KI_SCORE_RANGES = {
  "A+": { min: 4.5, max: 5 }, A: { min: 3.5, max: 4.49 },
  B: { min: 2.5, max: 3.49 }, C: { min: 2, max: 2.49 }, D: { min: 1, max: 1.99 },
} as const;
export function cqttScoreForKi(e: Evaluation, ki: Ki, score: number): Draft {
  if (ki === "K") throw new Error("Ki K là không đánh giá, không nhập điểm.");
  const range = KI_SCORE_RANGES[ki];
  if (!Number.isFinite(score) || score < range.min - 1e-8 || score > range.max + 1e-8)
    throw new Error("Điểm Ki " + ki + " phải trong khoảng " + range.min + "–" + range.max + ".");
  const issue = kiError({ ...e, councilScore: score, ki });
  if (issue) throw new Error(issue);
  const allocated = allocateCouncilScores(e.criteria, score);
  const key = Math.round(allocated.filter((c) => c.group === "A").reduce((sum, c) => sum + c.weight * c.council!, 0) * 100) / 100;
  return { proposedKi: ki, cqttKey: key, cqttFunction: Math.round((score - key) * 100) / 100 };
}
export function proposeCqttKi(e: Evaluation, ki: Ki): Draft {
  if (ki === "K") throw new Error("Ki K là không đánh giá, không nhập điểm.");
  return cqttScoreForKi(e, ki, KI_SCORE_RANGES[ki].min);
}

export function processCqttBatch(evaluations: Evaluation[], role: PreviewRole, ids: string[], drafts: Record<string, Draft>, request: boolean | "council", at: string): Evaluation[] {
  if (role !== "cqtt") throw new Error("Chỉ CQTT được thực hiện thao tác này.");
  if (!ids.length || new Set(ids).size !== ids.length) throw new Error("Không có hồ sơ hợp lệ để xử lý.");
  const updates = new Map<string, Evaluation>();
  for (const id of ids) {
    const e = evaluations.find((item) => item.id === id);
    if (!e || (e.step !== "cqtt" && !(request !== false && e.step === "cqtt_report"))) throw new Error("Danh sách đã thay đổi, hồ sơ chưa đủ điều kiện CQTT xử lý.");
    try {
      const saved = e.step === "cqtt_report" ? e : saveDraft(e, role, drafts[id] ?? {}, at);
      const next = request === "council" ? transition(saved.step === "cqtt" ? transition(saved, role, "finish", {}, at) : saved, role, "send", {}, at) : request ? transition(saved, role, "request", { ...(drafts[id]?.returnStage ? { returnStage: drafts[id]!.returnStage } : {}), ...(drafts[id]?.note ? { note: drafts[id]!.note } : {}) }, at) : saved;
      updates.set(id, next);
    } catch (error) { throw new Error(e.owner + ": " + (error instanceof Error ? error.message : "Dữ liệu không hợp lệ")); }
  }
  return evaluations.map((e) => updates.get(e.id) ?? e);
}

export function councilAutoKi(e: Evaluation): Ki {
  if (e.councilScore === undefined) return "K";
  if (e.locationCompliance === "Không tuân thủ" || e.laborCompliance === "Bị xử lý kỷ luật lao động") return "D";
  const ki = rating(e.councilScore).ki;
  return e.laborCompliance === "Vi phạm nhưng chưa đến mức bị xử lý kỷ luật" && ["A+", "A"].includes(ki) ? "B" : ki;
}
/**
 * CQTT sao chép kết quả CQTT: Điểm đánh giá = Điểm CQTT, Ki = Ki CQTT đề xuất (nếu có, không thì theo điểm),
 * và điền Tuân thủ địa điểm / nội quy sao cho khớp Ki đó (Ki D: bị xử lý kỷ luật; Ki thấp hơn mức điểm: vi phạm nội quy).
 */
export function councilCopyFromCqtt(e: Evaluation): Draft {
  const score = cqttTotal(e);
  if (score === null) return {};
  const byScore = rating(score).ki;
  const ki = e.proposedKi && e.proposedKi !== "K" ? e.proposedKi : byScore;
  const order: Ki[] = ["D", "C", "B", "A", "A+"];
  const laborCompliance =
    ki === "D" && score >= 2 ? "Bị xử lý kỷ luật lao động"
      : order.indexOf(ki) < order.indexOf(byScore) ? "Vi phạm nhưng chưa đến mức bị xử lý kỷ luật"
        : "Tuân thủ";
  return { councilScore: score, ki, locationCompliance: "Tuân thủ", laborCompliance };
}
export function councilKiDraft(ki: Ki): Draft {
  return { ki, councilScore: ki === "K" ? undefined : KI_SCORE_RANGES[ki].min };
}

// Mẫu bước Tổ giúp việc: một số phiếu đã có ý kiến của các bộ phận.
EVALUATIONS.filter((e) => e.step === "support").forEach((e) => {
  const existing = new Map((e.supportOpinions ?? []).map((opinion) => [opinion.role, opinion]));
  e.supportOpinions = [
    { role: "politics" as PreviewRole, dept: "Cơ quan Chính trị", note: existing.get("politics")?.note ?? "Thống nhất kết quả tự đánh giá.", at: existing.get("politics")?.at ?? "02/11/2026 09:00:00", confirmed: true },
    { role: "hr" as PreviewRole, dept: "Tổ chức Nhân lực", note: existing.get("hr")?.note ?? "Đề nghị bổ sung minh chứng nhiệm vụ đào tạo nội bộ.", at: existing.get("hr")?.at ?? "02/11/2026 10:30:00", confirmed: true },
    { role: "support_strategy" as PreviewRole, dept: "Ban Chiến lược", note: existing.get("support_strategy")?.note ?? "Thống nhất kết quả tổng hợp.", at: existing.get("support_strategy")?.at ?? "02/11/2026 11:00:00", confirmed: true },
  ];
});

// Bỏ luồng CQTT gửi Hội đồng: hồ sơ mẫu ở bước rà soát CQTT cũ chuyển sang bước CQTT chấm điểm, tính Ki.
EVALUATIONS.forEach((e) => {
  if (["cqtt", "response", "cqtt_report"].includes(e.step)) {
    e.step = "council";
    delete e.response;
    delete e.responseNote;
  }
  // CQTT không còn bước điều chỉnh: hồ sơ mẫu "Chờ CQTT điều chỉnh" về lại CQTT đang đánh giá.
  if (e.step === "council_adjust") {
    e.step = "council";
    e.note = "";
    delete e.directorSigningStatus;
  }
});
