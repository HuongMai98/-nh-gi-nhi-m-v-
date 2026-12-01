import { toast } from "sonner";
import { EvaluationExportMenu } from "@/components/EvaluationExportMenu";
import { TaskDetailDialog } from "@/components/TaskDetailDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { evaluationCsvRows } from "@/lib/evaluation-csv";
import { ExportEvaluationPdf } from "@/components/ExportEvaluationPdf";
import { EditIcon } from "@/components/icons";
import { CURRENT_USER, canActOnSelf, canSubmitEvaluation } from "@/lib/users";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Fragment, useEffect, useState } from "react";
import { Check, ChevronDown, ClipboardCheck, Copy, Download, MessageSquare, MoreVertical, Plus, Save, Send, Trash2, Undo2 } from "lucide-react";
import { AppShell, StatusPill, statusStepClasses } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { AggregateForm, exportCsv, fieldClass, LABOR } from "@/components/AggregateForm";
import { DirectorSigningDialog } from "@/components/DirectorSigningDialog";
import { useEvaluations } from "@/components/evaluation-context";
import { roleOf, statusLabelOf, statusToneOf,
  STATUS,
  STEPS,
  MAIN_STEPS,
  mainStage,
  ROLES,
  stageRole,
  officeFor,
  selfEditable,
  totalScore,
  unitTotalScore,
  unitScoreTotal,
  allocatedTotal,
  cqttTaskTotal,
  cqttGroupsFromTasks,
  cqttTaskScores,
  cqttTotal,
  councilAutoKi,
  defaultUnitSubsection,
  rating,
  assignedTargetPeriodLabel,
  UNIT_SECTION_LABELS,
  UNIT_SUBSECTION_LABELS,
  templateResult,
  getEvaluation,
  type Evaluation,
  type Criterion,
  type UnitSection,
  type Action,
  type Draft,
  isSupportCommenterOf,
  isSupportMemberOf,
  supportOpinionOf,
  canonicalRole,
  isPerformerRole,
} from "@/lib/evaluation";
import { CreateEvaluationDialog, EVALUATION_FORM_ACTIONS_ID } from "@/components/CreateEvaluationDialog";
import { STAGES, handlerFor, returnLabel, slaFor, slaLabel, stageOf, type StageKey } from "@/lib/workflow";
import { cn } from "@/lib/utils";
export const Route = createFileRoute("/danh-gia/$id")({
  validateSearch: (search: Record<string, unknown>): { mode?: "edit"; action?: "unit-sign" } => ({
    ...(search["mode"] === "edit" ? { mode: "edit" as const } : {}),
    ...(search["action"] === "unit-sign" ? { action: "unit-sign" as const } : {}),
  }),
  loader: ({ params }) => getEvaluation(params.id) ?? null,
  head: () => ({ meta: [
    { title: "Phiếu đánh giá — vOffice" },
    { name: "description", content: "Chi tiết kết quả nhiệm vụ, điểm đánh giá và lịch sử xử lý phiếu trên vOffice." },
    { property: "og:title", content: "Phiếu đánh giá — vOffice" },
    { property: "og:description", content: "Chi tiết kết quả nhiệm vụ, điểm đánh giá và lịch sử xử lý phiếu trên vOffice." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Detail,
});
function Detail() {
  const { evaluations, previewRole } = useEvaluations();
  const { id } = Route.useParams();
  const loaded = Route.useLoaderData();
  const { mode } = Route.useSearch();
  const { action } = Route.useSearch();
  const navigate = Route.useNavigate();
  const ev = evaluations.find((e) => e.id === id) ?? loaded;
  if (!ev) throw notFound();
  const strategyOffice = previewRole === "strategy" && ev.block === "Khối Đơn vị" && ev.step === "office";
  const editAllowed = ev.step !== "done" && (strategyOffice || roleOf(ev) === canonicalRole(previewRole) && (ev.step !== "self" || previewRole === "cqdv" || canActOnSelf(ev, CURRENT_USER)));
  const showView = () => { void navigate({ search: {} }); };
  // CQTT vào phiếu ở bước chấm điểm thì chấm ngay, không phải bấm "Đánh giá" thêm lần nữa.
  const councilDirect = previewRole === "council" && ["council", "council_adjust"].includes(ev.step);
  if (mode === "edit" && (ev.step === "self" || ev.step === "response") && editAllowed) return <AppShell title="Chỉnh sửa đánh giá" crumbs={<><Link to="/" className="hover:text-foreground">Đánh giá</Link><span>›</span><span>Chỉnh sửa đánh giá</span></>} actions={<div id={EVALUATION_FORM_ACTIONS_ID} className="flex flex-wrap gap-2" />}><CreateEvaluationDialog key={ev.id} existing={ev} open onOpenChange={(open) => { if (!open) showView(); }} onCreated={showView} /></AppShell>;
  return (
    <EvaluationDetail
      key={`${ev.id}-${ev.updated}-${ev.history?.length ?? 0}-${ev.step}-${previewRole}-${mode ?? "view"}`}
      ev={ev}
      openUnitSigning={action === "unit-sign"}
      readOnly={(mode !== "edit" && !councilDirect) || !editAllowed}
      onEdit={editAllowed ? () => { void navigate({ search: { mode: "edit" } }); } : undefined}
      onCqttFinished={() => { void navigate({ to: "/", search: { cqtt: "report" } }); }}
      onCouncilSaved={() => { void navigate({ to: "/", search: { council: "completed" } }); }}
    />
  );
}
export function EvaluationDetail({ ev, openUnitSigning = false, readOnly = false, onEdit, onCqttFinished, onCouncilSaved }: { ev: Evaluation; openUnitSigning?: boolean; readOnly?: boolean; onEdit?: (() => void) | undefined; onCqttFinished?: (() => void) | undefined; onCouncilSaved?: (() => void) | undefined }) {
  const { previewRole, updateEvaluation, workflows, commentSupport, confirmSupport } = useEvaluations();
  // CQ/CQĐV xem phiếu của người thực hiện thuộc Khối Đơn vị: chỉ mở dữ liệu
  // Tổng hợp KPI sau khi Ban Chiến lược đã tổng hợp phiếu đó.
  const cqdvUnitDetail = previewRole === "cqdv" && ev.block === "Khối Đơn vị";
  const cqdvKpiReady = cqdvUnitDetail && !!ev.officeSummarized;
  const detailTabs: (readonly ["personal" | "kpi" | "ki", string])[] = cqdvUnitDetail
    ? ([
        ["personal", "Phiếu đánh giá"],
        ...(cqdvKpiReady ? [["ki", "Tổng hợp KPI"] as const] : []),
      ] as const)
    : ([
        ["personal", "Phiếu đánh giá"],
        ["kpi", "Tổng hợp đánh giá"],
        ["ki", "Tổng hợp KPI"],
      ] as const);
  const [tab, setTab] = useState<"personal" | "kpi" | "ki" | "appendix" | "assignment">(
    (previewRole === "cqtt" && ev.step === "cqtt" || previewRole === "council" && ["council", "council_adjust"].includes(ev.step)) && !readOnly
      ? "personal"
      : ["council", "council_adjust", "ceo"].includes(ev.step)
        ? "ki"
        : ["cqtt", "cqtt_report"].includes(ev.step)
          ? "kpi"
          : "personal",
  );
  useEffect(() => {
    if (!detailTabs.some(([key]) => key === tab)) setTab("personal");
  }, [cqdvKpiReady, cqdvUnitDetail, tab]);
  const [items, setItems] = useState<Criterion[]>(ev.criteria.map((c) => ({ ...c, council: previewRole === "council" && !ev.councilReviewed && !ev.councilTaskScored ? undefined : c.council })));
  const [aggregateDraft, setAggregateDraft] = useState<Draft>({});
  const [cqttTouched, setCqttTouched] = useState(false);
  const [note, setNote] = useState("");
  const [requestOpen, setRequestOpen] = useState(false);
  const [taskIndex, setTaskIndex] = useState<number | null>(null);
  const [requestReason, setRequestReason] = useState("");
  const [requestError, setRequestError] = useState("");
  const response = "Tiếp thu" as const;
  const [responseNote, setResponseNote] = useState(ev.responseNote ?? "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [unitSigningOpen, setUnitSigningOpen] = useState(openUnitSigning);
  const strategyOffice = previewRole === "strategy" && ev.block === "Khối Đơn vị" && ev.step === "office";
  const unitReadyForSigning = previewRole === "cqdv" && ev.block === "Khối Đơn vị" && !!ev.officeSummarized && !ev.directorSigningStatus;
  const cqdvResponse = previewRole === "cqdv" && ev.block === "Khối Đơn vị" && ev.step === "self" && !!ev.officeReturnPending;
  const cqdvReferenceScores = cqdvResponse ? items.map((item) => item.cqtt ?? item.council ?? null) : null;
  const own = !readOnly && ev.step !== "ceo" && (strategyOffice || roleOf(ev) === canonicalRole(previewRole) && (ev.step !== "self" || canActOnSelf(ev, CURRENT_USER)));
  // Tổ giúp việc: 4 bộ phận đều gửi điều chỉnh được; Văn phòng (đại diện) gửi CQTT; 3 bộ phận còn lại cho ý kiến.
  const supportMember = ev.step === "support" && isSupportMemberOf(ev.block, previewRole);
  const [supportNote, setSupportNote] = useState("");
  const [supportMsg, setSupportMsg] = useState("");
  const canSelf = own && selfEditable(ev, previewRole);
  const canRespond = own && ev.step === "response";
  // CQTT chấm từng công việc ngay trên form Phiếu đánh giá, cột QLTT đánh giá.
  const canCqttTasks = own && (ev.step === "cqtt" || ev.step === "cqtt_report" || strategyOffice);
  const canCouncilTasks = own && previewRole === "council" && ["council", "council_adjust"].includes(ev.step);
  const showCouncilTasks = !isPerformerRole(previewRole) && (previewRole === "council" || !!ev.councilTaskScored);
  const qlttSummaryScore = ev.block === "Khối Đơn vị" && items.some(c => c.cqtt !== undefined)
    ? unitScoreTotal(items, "cqtt")
    : ["council", "council_adjust", "ceo", "approved", "dispatch", "sign", "done"].includes(ev.step)
      ? allocatedTotal(items)
      : items.some(c => c.cqtt !== undefined) ? cqttTaskTotal(items) : cqttTotal(ev);
  // Điểm QLTT đã lưu hiển thị chỉ đọc; bấm Chỉnh sửa để sửa tiếp trước khi Hoàn tất đánh giá.
  const [cqttEditing, setCqttEditing] = useState(!ev.criteria.some((c) => c.cqtt !== undefined));
  const cqttInputs = canCqttTasks && cqttEditing;
  // Đánh giá tuân thủ: BCL được chỉnh sửa tại bước BCL thẩm định của Khối Đơn vị.
  const canCompliance = own && (strategyOffice || ["cqtt", "cqtt_report", "council", "council_adjust", "ceo"].includes(ev.step));
  const [compliance, setCompliance] = useState({
    locationCompliance: ev.locationCompliance ?? "",
    laborCompliance: ev.laborCompliance ?? "",
    cultureCompliance: ev.cultureCompliance ?? "",
  });
  const [complianceTouched, setComplianceTouched] = useState(false);
  const councilPreview = showCouncilTasks && ["council", "council_adjust"].includes(ev.step);
  const cqttPreview = previewRole === "cqtt" && ["cqtt", "cqtt_report", "response"].includes(ev.step);
  const councilScore = cqttPreview ? cqttTaskTotal(items) : allocatedTotal(items);
  const councilReady = councilScore !== null && items.length > 0 && items.every(c => {
    const score = cqttPreview ? c.cqtt : c.council;
    return score !== undefined && Number.isFinite(score) && score >= 1 && score <= 5;
  })
    && !!compliance.locationCompliance && !!compliance.laborCompliance;
  const preview: Evaluation = {
    ...ev, ...compliance, criteria: items,
    councilScore: councilReady ? councilScore! : undefined,
    ki: undefined, councilReviewed: councilReady,
    approvedScore: undefined, approvedKi: undefined,
  };
  if (councilReady) preview.ki = councilAutoKi(preview);
  // BCL thẩm định phiếu Khối Đơn vị đang xem điểm QLTT trên từng nhiệm vụ.
  // Khi đã chấm đủ, hiển thị ngay Ki dự kiến; không cần chờ bước trình ký TGĐ.
  const bclScoreReady = previewRole === "strategy" && ev.block === "Khối Đơn vị"
    && items.length > 0
    && items.filter((item) => item.unitSection !== "F").every((item) => item.cqtt !== undefined);
  const bclPreview: Evaluation = bclScoreReady
    ? { ...preview, councilScore: unitScoreTotal(items, "cqtt"), councilReviewed: true, ki: councilAutoKi({ ...preview, councilScore: unitScoreTotal(items, "cqtt") }) }
    : preview;
  const cqdvResponseReady = cqdvResponse
    && items.filter((item) => item.unitSection !== "F").every((item) => item.cqtt !== undefined);
  const cqdvResponseScore = cqdvResponseReady ? unitScoreTotal(items, "cqtt") : undefined;
  const cqdvResponsePreview: Evaluation = cqdvResponseScore !== undefined
    ? { ...preview, councilScore: cqdvResponseScore, councilReviewed: true, ki: councilAutoKi({ ...preview, councilScore: cqdvResponseScore }) }
    : preview;
  const result = templateResult(councilPreview || cqttPreview || bclScoreReady ? bclPreview : cqdvResponseReady ? cqdvResponsePreview : ev);
  // Trả về theo cấu hình luồng duyệt: người xử lý chọn bước đích trong danh sách được phép.
  const flow = workflows[ev.block];
  const fromStage = stageOf(ev.step);
  const currentCustom = ev.step === "custom" ? flow.customStages?.find((s) => s.id === ev.customStageId) : undefined;
  const cqttCanRequest = ev.step === "cqtt" && !!cqttGroupsFromTasks(items) && items.some(c => Math.abs((c.cqtt ?? c.self) - c.self) > 0.000001);
  const allowedReturns: StageKey[] = supportMember
    ? (flow.stages.find((s) => s.key === "office")?.returnTo ?? [])
    : !own
    ? []
    : ev.step === "custom"
      ? (currentCustom?.returnTo ?? [])
      // CQTT chấm đủ và lệch điểm tự đánh giá thì được gửi điều chỉnh ngay từ phiếu.
      : (cqttCanRequest || ["office", "support", "council", "council_adjust", "ceo"].includes(ev.step))
        ? (flow.stages.find((s) => s.key === fromStage)?.returnTo ?? [])
        : [];
  const [returnStage, setReturnStage] = useState<StageKey | "">("");
  const chosenReturn = allowedReturns.includes(returnStage as StageKey) ? (returnStage as StageKey) : allowedReturns[0];
  const returnAction: Action = ev.step === "cqtt" ? "request" : "return";
  // Văn phòng thẩm định và Tổ giúp việc gửi điều chỉnh qua popup nhập lý do.
  const opinions = (ev.history ?? []).filter((h) => h.note?.trim());
  const popupReturn = supportMember || strategyOffice || (previewRole === "office" && ev.step === "office");
  const returnText =
    strategyOffice || (previewRole === "office" && ev.step === "office") || supportMember ? "Gửi điều chỉnh" : ev.step === "cqtt" ? "Gửi điều chỉnh" : allowedReturns.length !== 1 ? "Trả về" : ev.step === "custom" ? `Trả về ${handlerFor(ev.block, allowedReturns[0]!)}` : returnLabel(ev.block, fromStage, allowedReturns[0]!);
  const run = (action?: Action, requestReasonOverride?: string) => {
    let patch: Draft =
      own && (["office", "cqtt", "council", "council_adjust"].includes(ev.step) || (ev.step === "ceo" && action === "approve"))
        ? aggregateDraft
        : {};
    if ((canCqttTasks || canCouncilTasks) && (cqttTouched || (canCouncilTasks && action === "finish" && tab === "personal"))) patch = { ...patch, criteria: items };
    // Gửi điều chỉnh từ phiếu: đã đánh giá đủ từng công việc thì tổng hợp luôn điểm để CQĐV/CQ tham chiếu.
    // Hoàn tất đánh giá thì chưa tổng hợp: CQTT bấm Tổng hợp ở màn danh sách.
    if (canCqttTasks && action === "request") {
      const groups = cqttGroupsFromTasks(items);
      if (groups) patch = { ...patch, criteria: items, ...groups };
    }
    if (canCompliance && complianceTouched && action !== "return")
      patch = {
        ...patch,
        ...Object.fromEntries(Object.entries(compliance).map(([k, v]) => [k, v || undefined])),
      };
    if (canSelf) patch = { criteria: items };
    else if (canRespond) patch = { criteria: items, response, responseNote };
    else if (action === "return") patch = { note, ...(chosenReturn ? { returnStage: chosenReturn } : {}) };
    else if (ev.step === "cqtt" && own && action === "request") patch = { ...patch, ...(note.trim() ? { note } : {}), ...(chosenReturn ? { returnStage: chosenReturn } : {}) };
    else if (ev.step === "cqtt" && own && note.trim()) patch = { ...patch, note };
    if ((action === "request" || (action === "return" && popupReturn)) && requestReasonOverride !== undefined) patch = { ...patch, note: requestReasonOverride.trim() };
    const issue = updateEvaluation(ev.id, patch, action);
    setError(issue ?? "");
    setMessage(
      issue ? "" : action === "finish" && (canCqttTasks || canCouncilTasks) ? "Đã lưu điểm QLTT đánh giá và hoàn tất đánh giá." : action ? "Đã chuyển hồ sơ." : "Đã lưu.",
    );
    if (!issue) {
      // Thông báo thành công theo tên nút: "Gửi đánh giá thành công", "Gửi CQTT thành công", "Gửi điều chỉnh thành công"…
      const label = action === "request" || action === "return" ? returnText : action ? actions.find((a) => a.action === action)?.label ?? (action === "submit" ? "Gửi đánh giá" : actionLabel(action)) : "Cập nhật đánh giá";
      if (label) toast.success(`${label} thành công`);
    }
    if (!issue) { setCqttTouched(false); setComplianceTouched(false); if (items.some((c) => c.cqtt !== undefined)) setCqttEditing(false); }
    if (!issue && canCouncilTasks && action === "finish") onCouncilSaved?.();
    // CQTT Hoàn tất đánh giá → về Danh sách, bộ lọc Đã hoàn tất đánh giá để tổng hợp.
    if (!issue && action === "finish" && previewRole === "cqtt") onCqttFinished?.();
    return issue;
  };
  const actions: { action: Action; label: string; outline?: boolean }[] = !own
    ? []
    : ev.step === "self"
      ? [{ action: "submit", label: "Gửi đánh giá" }]
      : ev.step === "office"
        ? strategyOffice
          ? (ev.block === "Khối Đơn vị"
            ? ev.officeSummarized ? [] : [{ action: "finish", label: "Hoàn thành TĐ" }]
            : [{ action: "send", label: "Trình ký CQ" }, { action: "sign_letter", label: "Trình ký công văn" }])
          : [{ action: "send", label: "Gửi tổ giúp việc" }]
        : ev.step === "support"
        ? previewRole === "support_office"
          ? ev.supportReviewed
            ? [{ action: "send", label: "Gửi CQTT" }]
            : [{ action: "finish", label: "Hoàn thành TĐ" }]
          : []
        : ev.step === "cqtt"
          ? [{ action: "finish", label: "Hoàn tất đánh giá" }]
              : ev.step === "response"
                ? [{ action: "respond", label: ev.block === "Khối Cơ quan" ? "Gửi đánh giá" : "Gửi phản hồi CQTT" }]
            : ev.step === "cqtt_report"
              ? [{ action: "send", label: "Gửi báo cáo CQTT" }]
              : ["council", "council_adjust"].includes(ev.step)
                ? [
                    {
                      action: "finish",
                      label: "Hoàn tất đánh giá",
                    },
                  ]
                : ev.step === "ceo"
                  ? [{ action: "approve", label: "Phê duyệt" }]
                  : ev.step === "approved"
                    ? [{ action: "send", label: `Gửi kết quả về ${officeFor(ev)}` }]
                    : ev.step === "dispatch"
                      ? [{ action: "send", label: "Gửi kết quả CQĐV/CQ" }]
                      : ev.step === "sign"
                        ? [{ action: "sign", label: "Trình ký phiếu ĐG kèm phiếu GNV" }]
                        : ev.step === "custom"
                          ? [{ action: "send", label: "Duyệt" }]
                          : [];
  // Nút trả về chỉ hiện khi bước hiện tại được cấu hình cho phép trả về.
  const visibleActions = allowedReturns.length
    ? [{ action: returnAction, label: returnText, outline: true }, ...actions]
    : actions;
  function downloadTemplate() {
    exportCsv(`Danh-gia-${ev.id}`, evaluationCsvRows([{ ...ev, ...aggregateDraft, ...compliance, criteria: items, ...((councilPreview || cqttPreview) ? { councilScore: preview.councilScore, ki: preview.ki, councilReviewed: preview.councilReviewed } : {}) }], tab === "kpi" ? "kpi" : tab === "ki" ? "ki" : "personal"));
  }
  const active: string = ev.step === "custom" ? `custom:${ev.customStageId}` : mainStage(ev.step);
  const unitFlowSteps: { key: string; label: string; actor: string }[] = [
    { key: "self", label: "Chờ tự đánh giá", actor: "CQĐV" },
    { key: "office", label: "BCL thẩm định", actor: "Ban Chiến lược" },
    { key: "ceo", label: "Đang trình ký", actor: "PTGĐ chuyên trách" },
    { key: "approved", label: "Đã phê duyệt", actor: "PTGĐ chuyên trách" },
  ];
  const unitActive = ev.step === "custom"
    ? active
    : ["support", "cqtt", "council"].includes(ev.step) ? "office"
      : ["dispatch", "sign"].includes(ev.step) ? "ceo"
        : active;
  // Tiến trình theo cấu hình luồng duyệt: chỉ hiện bước đang áp dụng (kèm bước tùy chỉnh); bước đã tắt bị bỏ qua.
  const stageForMain = (key: string): StageKey | null => (key === "approved" || key.startsWith("custom:") ? null : (key as StageKey));
  const shownSteps: { key: string; label: string; actor: string }[] = ev.block === "Khối Đơn vị" ? unitFlowSteps : MAIN_STEPS.filter((s) => {
    const stage = stageForMain(s.key);
    // Khối Cơ quan gửi thẳng vào Tổ giúp việc; không hiển thị bước Văn phòng thẩm định riêng.
    if (ev.block === "Khối Cơ quan" && s.key === "office") return false;
    return !stage || s.key === active || flow.stages.find((x) => x.key === stage)?.enabled;
  }).flatMap((s) => [
    s,
    ...(flow.customStages ?? [])
      .filter((cs) => cs.after === s.key && (cs.enabled || active === `custom:${cs.id}`))
      .map((cs) => ({ key: `custom:${cs.id}`, label: cs.name, actor: cs.handler })),
  ]);
  const activeIndex = shownSteps.findIndex((s) => s.key === (ev.block === "Khối Đơn vị" ? unitActive : active));
  const sla = slaFor(ev);
  return (
    <AppShell
      crumbs={
        <>
          <Link to="/">Đánh giá</Link>
          <span>›</span>
          <span>{ev.id}</span>
        </>
      }
      title={`${readOnly ? "Xem đánh giá" : "Chỉnh sửa đánh giá"} – ${ev.unit}`}
      actions={
        <>

          {readOnly && onEdit && ((previewRole === "cqtt" && ev.step === "cqtt" || previewRole === "council" && ["council", "council_adjust"].includes(ev.step)) ? <Button onClick={onEdit}><ClipboardCheck />Đánh giá</Button> : <Button variant="outline" onClick={onEdit}><EditIcon />Chỉnh sửa</Button>)}
          {readOnly && ev.step === "self" && isPerformerRole(previewRole) && canSubmitEvaluation(ev, CURRENT_USER) && <Button onClick={() => run("submit")}><Send />Gửi đánh giá</Button>}
          {canCqttTasks && !cqttEditing && (
            <Button variant="outline" onClick={() => { setCqttEditing(true); setTab("personal"); }}>
              <EditIcon />
              Chỉnh sửa
            </Button>
          )}
          {(canSelf || canRespond || ((cqttInputs || canCouncilTasks) && tab === "personal") || (canCompliance && complianceTouched)) && (
            <Button variant="outline" onClick={() => run()}>
              <Save />
              Lưu
            </Button>
          )}
          {supportMember && isSupportCommenterOf(ev.block, previewRole) && (
            <Button onClick={() => { const issue = confirmSupport(ev.id, supportNote); setSupportMsg(issue ?? "Đã xác nhận đánh giá."); setError(issue ?? ""); }} disabled={!!supportOpinionOf(ev, previewRole)?.confirmed}>
              <Check />
              {supportOpinionOf(ev, previewRole)?.confirmed ? "Đã xác nhận" : "Xác nhận đánh giá"}
            </Button>
          )}
          {visibleActions.map((a) => (
            <Button
              key={`${a.action}-${a.label}`}
              variant={a.outline ? "return" : "default"}
              onClick={() => { if ((a.action === "request" && previewRole === "cqtt") || (a.action === "return" && popupReturn)) { setRequestReason(note.trim() || ev.note || ""); setRequestError(""); setRequestOpen(true); } else run(a.action); }}
            >
              {a.outline ? <Undo2 /> : a.action === "approve" ? <Check /> : <Send />}
              {a.label}
            </Button>
          ))}
          {unitReadyForSigning && <Button onClick={() => setUnitSigningOpen(true)}><Send />Trình ký CQ</Button>}
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="icon" aria-label="Xuất file" title="Xuất file"><MoreVertical /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <ExportEvaluationPdf menuItem evaluations={[{ ...ev, ...aggregateDraft, ...compliance, criteria: items, ...((councilPreview || cqttPreview) ? { councilScore: preview.councilScore, ki: preview.ki, councilReviewed: preview.councilReviewed } : {}) }]} mode={tab === "kpi" ? "kpi" : tab === "ki" ? "ki" : "personal"} />
              <DropdownMenuItem className="gap-2" onSelect={downloadTemplate}><Download className="size-4" />Xuất CSV</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      }
    >
      <DirectorSigningDialog evaluations={[ev]} open={unitSigningOpen} onOpenChange={setUnitSigningOpen} />
      <Dialog open={requestOpen} onOpenChange={setRequestOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={event => {
            event.preventDefault();
            if (!requestReason.trim()) { setRequestError("Vui lòng nhập lý do yêu cầu điều chỉnh."); return; }
            const issue = popupReturn ? run("return", requestReason) : run("request", requestReason);
            if (issue) setRequestError(issue); else setRequestOpen(false);
          }}>
            <DialogHeader><DialogTitle>Gửi điều chỉnh</DialogTitle></DialogHeader>
            <label className="my-4 block space-y-2 text-sm font-medium">Lý do điều chỉnh <span className="text-primary">*</span>
              <textarea autoFocus aria-label="Lý do gửi điều chỉnh" className="mt-2 block min-h-28 w-full rounded-md border border-input bg-card p-3 text-sm font-normal" value={requestReason} onChange={event => { setRequestReason(event.target.value); setRequestError(""); }} placeholder="Nhập lý do yêu cầu điều chỉnh..." />
            </label>
            {requestError && <p role="alert" className="mb-3 text-sm text-primary">{requestError}</p>}
            <DialogFooter><Button type="button" variant="outline" onClick={() => setRequestOpen(false)}>Hủy</Button><Button type="submit"><Send />{popupReturn ? "Gửi điều chỉnh" : "Xác nhận gửi"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {error && (
        <p role="alert" className="mb-4 rounded-md border border-primary p-3 text-sm text-primary">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mb-4 text-sm text-success">
          {message}
        </p>
      )}
      <ol
        aria-label="Tiến trình đánh giá"
        className="mb-5 flex overflow-x-auto rounded-lg border p-4"
      >
        {shownSteps.map((s, i) => {
          const complete = i < activeIndex || active === "approved";
          const current = s.key === (ev.block === "Khối Đơn vị" ? unitActive : active);
          return (
            <li
              key={s.key}
              aria-current={current ? "step" : undefined}
              className="flex min-w-44 flex-1 items-center gap-3"
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold",
                  complete
                    ? "border-success bg-success text-primary-foreground"
                    : current
                      ? statusStepClasses[STATUS[ev.step].tone]
                      : "border-border text-muted-foreground",
                )}
              >
                {complete ? <Check className="h-4 w-4" /> : i + 1}
              </span>
              <div className="text-xs leading-tight">
                <div
                  className={cn(
                    "font-medium",
                    current && !complete && "font-semibold text-foreground",
                  )}
                >
                  {s.label}
                </div>
                <div className="mt-0.5 text-muted-foreground">
                  {stageForMain(s.key) ? handlerFor(ev.block, stageForMain(s.key)!) : s.actor}
                </div>
                {current && sla && (
                  <div className={cn("mt-1 font-medium", sla.overdue ? "text-primary" : "text-muted-foreground")}>
                    Hạn {sla.due.toLocaleDateString("vi-VN")} · {slaLabel(sla)}
                  </div>
                )}
              </div>
              {i < shownSteps.length - 1 && (
                <div
                  className={cn("mx-1 h-px min-w-5 flex-1", complete ? "bg-success" : "bg-border")}
                />
              )}
            </li>
          );
        })}
      </ol>
      {!own && ev.step !== "done" && (
        <p className="mb-4 text-sm text-muted-foreground">
          {readOnly ? "Chế độ xem đánh giá." : `Chọn vai trò ${ROLES[roleOf(ev)]} để xử lý bước hiện tại.`}
        </p>
      )}
      {canRespond && (
        <section className="mb-5 space-y-3 rounded-lg border p-4">
          <h2 className="font-semibold">Phản hồi CQTT</h2>
          <p className="text-sm">Hình thức phản hồi: Tiếp thu</p>
          <textarea
            aria-label="Nội dung phản hồi"
            className="min-h-24 w-full rounded-md border p-3 text-sm"
            value={responseNote}
            onChange={(e) => setResponseNote(e.target.value)}
            placeholder="Nội dung tiếp thu..."
          />
          <p className="text-xs text-muted-foreground">
            Bổ sung kết quả thực hiện tại tab Phiếu đánh giá. Điểm tự đánh giá và điểm CQTT giữ
            nguyên.
          </p>
        </section>
      )}
      {(ev.step === "response" || ev.step === "council_adjust") && <p className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{ev.step === "response" ? "CQTT yêu cầu phản hồi. CQ/CQĐV bấm Chỉnh sửa đánh giá để Tiếp thu, cập nhật dữ liệu và gửi CQTT chấm lại." : "GĐ yêu cầu điều chỉnh. CQTT cập nhật đánh giá và trình lại GĐ."}</p>}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <details open className="group mb-4 overflow-hidden rounded-lg border">
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 bg-muted/40 px-4 py-3 [&::-webkit-details-marker]:hidden">
              <div><span className="text-sm font-semibold">Thông tin người đánh giá</span><span className="ml-3 text-sm text-muted-foreground">{ev.owner}</span></div>
              <span className="flex items-center gap-2 text-xs text-muted-foreground"><span className="group-open:hidden">Mở rộng</span><span className="hidden group-open:inline">Thu gọn</span><ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" /></span>
            </summary>
            <div className="border-t p-4">
              <section aria-label="Thông tin người đánh giá" className="grid grid-cols-1 items-start gap-x-5 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {[["Họ và tên", ev.owner], ["Đơn vị", ev.unit], ["Chức danh", ev.jobTitle], ["Phiếu giao nhiệm vụ", ev.assignmentRef], ["Kỳ đánh giá", ev.period]].map(([label, value]) => <div key={label}><div className="text-xs text-muted-foreground">{label}</div><div className="mt-1 font-medium">{value || "—"}</div></div>)}
                <div>
                  <div className="text-xs text-muted-foreground">Trạng thái</div>
                  <div className="mt-1"><StatusPill tone={statusToneOf(ev)}>{statusLabelOf(ev)}</StatusPill></div>
                </div>
              </section>
            </div>
          </details>
          <div
            className="mb-4 flex flex-wrap gap-1 border-b"
            role="tablist"
            aria-label="Form hồ sơ"
          >
            {detailTabs
              // Văn phòng thẩm định: chỉ có Phiếu đánh giá, chưa có dữ liệu Tổng hợp.
              .filter(([key]) => !["office", "support"].includes(ev.step) || key === "personal")
              .map(([key, label]) => (
                <button
                  role="tab"
                  aria-selected={tab === key}
                  key={key}
                  onClick={() => setTab(key)}
                  className={cn(
                    "px-4 py-3 text-sm",
                    tab === key
                      ? "border-b-2 border-primary font-semibold text-primary"
                      : "text-muted-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
          </div>
          {tab === "kpi" || tab === "ki" || tab === "appendix" ? (
            <fieldset disabled={readOnly} className="m-0 min-w-0 border-0 p-0"><legend className="mb-2 flex w-full justify-end"><EvaluationExportMenu evaluations={[{ ...ev, ...aggregateDraft }]} mode={tab === "kpi" ? "kpi" : "ki"} onCsv={() => exportCsv(`Tong-hop-${ev.id}`, evaluationCsvRows([{ ...ev, ...aggregateDraft }], tab === "kpi" ? "kpi" : "ki"))} /></legend><AggregateForm allowPdfExport={false} evaluations={[ev]} mode={tab} onDraftChange={setAggregateDraft} /></fieldset>
          ) : (
            <section className="space-y-4">
              {tab === "personal" && <h2 className="font-semibold">Phiếu đánh giá kết quả thực hiện nhiệm vụ/công việc</h2>}
              <PersonalTable
                items={items}
                assignment={tab === "assignment"}
                unitForm={ev.block === "Khối Đơn vị"}
                period={ev.period}
                canSelf={canSelf && tab === "personal"}
                canResult={(canSelf || canRespond) && tab === "personal"}
                canCqtt={cqttInputs && tab === "personal"}
                showCouncil={showCouncilTasks}
                canCouncil={canCouncilTasks && tab === "personal"}
                councilVisible={!["council", "council_adjust"].includes(ev.step) || !!ev.councilReviewed}
                cqttRef={cqdvResponse ? cqdvReferenceScores : ev.step === "response" || showCouncilTasks ? cqttTaskScores(items, cqttTotal(ev)) : null}
                onChange={(next) => { if (ev.block === "Khối Đơn vị" && (unitTotalScore(next) > 5 || unitScoreTotal(next, "cqtt") > 5 || unitScoreTotal(next, "council") > 5)) { setError("Tổng điểm KPI cộng điểm cộng không được vượt quá 5."); return; } setError(""); setItems(next); if (canCqttTasks || canCouncilTasks) setCqttTouched(true); }}
                onOpenTask={setTaskIndex}
              />
              {taskIndex !== null && items[taskIndex] && <TaskDetailDialog ev={ev} criterion={items[taskIndex]!} index={taskIndex} onClose={() => setTaskIndex(null)} />}

            </section>
          )}
        </div>
        <aside className="space-y-4" aria-label="Kết quả và ý kiến đánh giá">
          <section className="rounded-lg border p-4 text-center">
            <div className="text-xs text-muted-foreground">
              {["approved", "dispatch", "sign", "done"].includes(ev.step)
                ? "Xếp loại đã phê duyệt"
                : "Xếp loại dự kiến"}
            </div>
            <div className="mt-1 text-5xl font-bold text-primary" data-testid="evaluation-ki">{result.ki}</div>
            <div className="mt-1 text-sm font-medium">
              {result.score === null && result.ki === "—" ? "Chưa có đánh giá" : result.rating}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t pt-3 text-sm" data-testid="review-score-summary">
              <div>
                <div className="text-xs text-muted-foreground">CBNV tự đánh giá</div>
                <div className="font-semibold">{(ev.block === "Khối Đơn vị" ? unitTotalScore(items) : totalScore(items)).toFixed(2)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">QLTT đánh giá</div>
                <div className="font-semibold" data-testid="qltt-summary-score">{qlttSummaryScore?.toFixed(2) ?? "—"}</div>
              </div>
            </div>
            <div className="mt-3 border-t pt-3 text-xs text-muted-foreground">
              {result.completion}
            </div>
          </section>
          <section className="rounded-lg border p-4 text-sm">
            <h2 className="mb-3 font-medium">Đánh giá của QLTT</h2>
            {(
              [
                ["Địa điểm làm việc", "locationCompliance", ["Tuân thủ", "Không tuân thủ"]],
                ["Nội quy lao động", "laborCompliance", LABOR],
                ["Văn hoá Viettel", "cultureCompliance", ["Tuân thủ", "Không tuân thủ"]],
              ] as const
            ).map(([label, key, options]) => (
              <label key={label} className="mb-3 block space-y-1.5 text-xs">
                <span className="block">{label}</span>
                <select
                  aria-label={label}
                  disabled={!canCompliance}
                  value={canCompliance ? compliance[key] : (ev[key] ?? "")}
                  onChange={(e) => { setCompliance((c) => ({ ...c, [key]: e.target.value })); setComplianceTouched(true); }}
                  className={cn("w-full min-w-0 rounded border bg-card px-2 py-1 text-xs", canCompliance && "h-8 border-input")}
                >
                  <option value="">—</option>
                  {[...new Set<string>([...options, ...(ev[key] ? [ev[key]!] : [])])].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
                {((canCompliance ? compliance[key] : ev[key]) ?? "").length > 25 && <span className="block whitespace-normal break-words leading-5 text-muted-foreground">{canCompliance ? compliance[key] : ev[key]}</span>}
              </label>
            ))}
          </section>
          <section className="rounded-lg border p-4 text-sm">
            <h2 className="mb-3 flex items-center gap-2 font-medium">
              <MessageSquare className="h-4 w-4" />Ý kiến xử lý
            </h2>
            {/* Chỉ hiện các lượt có nội dung ý kiến; thao tác không kèm nội dung xem ở Lịch sử xử lý. */}
            {opinions.map((h, i) => (
              <div key={i} className="mb-2 rounded bg-muted p-2 text-xs">
                <b>{h.actorName ?? ROLES[h.role]}</b> · {h.at}
                <div className="mt-0.5 text-muted-foreground">{actionLabel(h.action)}</div>
                <div className="mt-1 whitespace-pre-wrap">{h.note}</div>
              </div>
            ))}
            {ev.note && !opinions.some((h) => h.note?.trim() === ev.note?.trim()) && (
              <div className="mb-3 rounded-md bg-muted p-2 text-xs">
                <b>Ý kiến / yêu cầu đã ghi nhận:</b>
                <p className="mt-1 whitespace-pre-wrap">{ev.note}</p>
              </div>
            )}
            {ev.response && (
              <p className="mb-3 rounded-md bg-muted p-2 text-xs">
                <b>{ev.response}:</b> {ev.responseNote} · Điểm CQTT được giữ nguyên.
              </p>
            )}
            {allowedReturns.length > 1 && (
              <label className="mb-2 block text-xs">
                Trả về bước
                <select
                  aria-label="Trả về bước"
                  className="mt-1 block h-9 w-full rounded-md border bg-card px-2 text-sm"
                  value={chosenReturn}
                  onChange={(e) => setReturnStage(e.target.value as StageKey)}
                >
                  {allowedReturns.map((k) => (
                    <option key={k} value={k}>{STAGES[k].name} — {handlerFor(ev.block, k)}</option>
                  ))}
                </select>

              </label>
            )}
            {/* CQTT và Văn phòng nhập lý do trong popup Gửi điều chỉnh, không nhập ở Ý kiến xử lý. */}
            {allowedReturns.length > 0 && !["cqtt", "office", "support"].includes(ev.step) && (
              <label className="block text-xs">
                {ev.step === "ceo" && chosenReturn === "council"
                  ? "Chỉ đạo điều chỉnh của GĐ"
                  : "Lý do trả về"}
                <textarea
                  aria-label="Lý do điều chỉnh"
                  className="mt-2 block min-h-20 w-full rounded-md border p-2 text-sm"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Nhập nội dung cụ thể..."
                />
              </label>
            )}

            {!ev.note &&
              !ev.response &&
              !opinions.length && (
                <p className="text-xs text-muted-foreground">Chưa có ý kiến xử lý.</p>
              )}
            {/* Nhập ý kiến (chung cho mọi vai trò, mọi bước) nằm dưới danh sách ý kiến đã có. */}
            <form className="mt-3 space-y-2 border-t pt-3" onSubmit={(event) => { event.preventDefault(); const issue = commentSupport(ev.id, supportNote); setSupportMsg(issue ?? "Đã gửi ý kiến."); if (!issue) setSupportNote(""); }}>
              <textarea aria-label="Nhập ý kiến" className="block min-h-20 w-full rounded-md border bg-card p-2 text-sm" value={supportNote} onChange={(event) => { setSupportNote(event.target.value); setSupportMsg(""); }} placeholder={`Ý kiến của ${ROLES[previewRole]}...`} />
              <div className="flex items-center justify-between gap-2">
                <span role="status" className={cn("text-xs", supportMsg.startsWith("Đã") ? "text-success" : "text-primary")}>{supportMsg}</span>
                <Button type="submit" size="sm" disabled={!supportNote.trim()}><Send className="h-3.5 w-3.5" />Gửi ý kiến</Button>
              </div>
            </form>
          </section>
        </aside>
      </div>
      <section className="mt-6 rounded-lg border p-4">
        <h2 className="mb-3 font-semibold">Lịch sử xử lý</h2>
        {!ev.history?.length && (
          <p className="text-sm text-muted-foreground">Dữ liệu mẫu chưa có lịch sử thao tác.</p>
        )}
        {ev.history?.map((h, i) => (
          <details key={i} className="border-t py-3 text-sm">
            <summary className="cursor-pointer">
              {h.at} · {h.actorName ?? ROLES[h.role]} · {actionLabel(h.action)} {h.note && `— ${h.note}`}
            </summary>
            <ul className="mt-2 space-y-1 rounded bg-muted p-3 text-xs">
              {historyChanges(h.before, h.after).map((line, j) => <li key={j}>{line}</li>)}
            </ul>
          </details>
        ))}
      </section>
      {ev.step === "done" && (
        <p className="mt-4 text-sm text-success">
          Đã ghi nhận trình ký phiếu đánh giá kèm {ev.assignmentRef ?? "phiếu GNV"}. Bản mẫu chưa
          kết nối dịch vụ ký số.
        </p>
      )}
    </AppShell>
  );
}
const HISTORY_FIELDS: Record<string, string> = {
  step: "Trạng thái", cqttKey: "Điểm CQTT – nhiệm vụ trọng tâm", cqttFunction: "Điểm CQTT – nhiệm vụ chức năng",
  cqtt: "Tổng điểm CQTT", council: "Điểm CQTT", proposedKi: "Ki đề xuất", cqttAdjustmentPercent: "% điều chỉnh CQTT",
  reviewAssistant: "Trợ lý rà soát", reviewRemark: "Nhận xét rà soát", ki: "Xếp loại Ki", location: "Tuân thủ địa điểm",
  labor: "Tuân thủ kỷ luật lao động", culture: "Tuân thủ văn hoá", response: "Phản hồi", responseNote: "Ý kiến phản hồi",
};
const historyValue = (key: string, v: unknown) =>
  v === undefined || v === null || v === "" ? "—"
    : key === "step" ? STEPS.find((s) => s.key === v)?.label ?? String(v)
      : typeof v === "number" ? String(Math.round(v * 100) / 100) : String(v);
// Đổi bản ghi lịch sử (JSON trước/sau) thành danh sách thay đổi dễ đọc.
function historyChanges(before: string, after: string): string[] {
  let a: unknown, b: unknown;
  try { a = JSON.parse(before); b = JSON.parse(after); } catch { return [`${before} → ${after}`]; }
  const lines: string[] = [];
  const criteriaChanges = (x: Criterion[] = [], y: Criterion[] = []) => {
    if (x.length !== y.length) lines.push(`Số nhiệm vụ: ${x.length} → ${y.length}`);
    y.forEach((c, i) => {
      const o = x[i];
      if (!o) return;
      const name = c.goal || `Nhiệm vụ ${i + 1}`;
      if (o.self !== c.self) lines.push(`${name} – tự đánh giá: ${historyValue("", o.self || undefined)} → ${historyValue("", c.self || undefined)}`);
      if (o.result !== c.result) lines.push(`${name} – kết quả: ${historyValue("", o.result)} → ${historyValue("", c.result)}`);
      if (o.council !== c.council) lines.push(`${name} – CQTT đánh giá: ${historyValue("", o.council)} → ${historyValue("", c.council)}`);
      if (o.cqtt !== c.cqtt) lines.push(`${name} – QLTT đánh giá: ${historyValue("", o.cqtt)} → ${historyValue("", c.cqtt)}`);
      if (o.weight !== c.weight) lines.push(`${name} – tỷ trọng: ${Math.round(o.weight * 100)}% → ${Math.round(c.weight * 100)}%`);
    });
  };
  if (Array.isArray(a) || Array.isArray(b)) criteriaChanges(a as Criterion[], b as Criterion[]);
  else {
    const x = (a ?? {}) as Record<string, unknown>, y = (b ?? {}) as Record<string, unknown>;
    for (const key of Object.keys(HISTORY_FIELDS)) {
      const from = historyValue(key, x[key]), to = historyValue(key, y[key]);
      if (from !== to) lines.push(`${HISTORY_FIELDS[key]}: ${from} → ${to}`);
    }
    if (JSON.stringify(x["criteria"]) !== JSON.stringify(y["criteria"]) && (x["criteria"] || y["criteria"]))
      criteriaChanges(x["criteria"] as Criterion[], y["criteria"] as Criterion[]);
  }
  return lines.length ? lines : ["Không thay đổi dữ liệu."];
}
function actionLabel(action: string) {
  return (
    (
      {
        submit: "Gửi hồ sơ",
        send: "Chuyển hồ sơ",
        return: "Yêu cầu điều chỉnh",
        request: "Yêu cầu phản hồi",
        respond: "Gửi phản hồi",
        finish: "Hoàn tất đánh giá",
        approve: "Phê duyệt",
        sign: "Trình ký",
      } as Record<string, string>
    )[action] ?? action
  );
}
function PersonalTable({
  items,
  assignment,
  unitForm,
  period,
  canSelf,
  canResult,
  canCqtt = false,
  showCouncil = false,
  canCouncil = false,
  councilVisible = true,
  cqttRef = null,
  onOpenTask,
  onChange,
}: {
  /** Mở màn chi tiết nhiệm vụ (module Nhiệm vụ) của mục tiêu thứ `index`. */
  onOpenTask?: (index: number) => void;
  /** Chờ CQ/CQĐV phản hồi: cột "QLTT đánh giá (1-5)" lấy điểm CQTT đã chấm từng công việc. */
  cqttRef?: (number | null)[] | null;
  items: Criterion[];
  assignment: boolean;
  unitForm: boolean;
  period: string;
  canSelf: boolean;
  canResult: boolean;
  canCqtt?: boolean;
  showCouncil?: boolean;
  canCouncil?: boolean;
  /** CQ/CQĐV chỉ thấy điểm CQTT ở cột QLTT đánh giá khi CQTT đã đánh giá xong. */
  councilVisible?: boolean;
  onChange: (items: Criterion[]) => void;
}) {
  // Cột QLTT đánh giá: điểm CQTT chấm từng công việc; sau CQTT là điểm phân bổ.
  const cqttScored = items.some((c) => c.cqtt !== undefined);
  const assignedTargetLabel = assignedTargetPeriodLabel(period);
  const qlttTotal = cqttRef
    ? Math.round(items.reduce((s, c, i) => s + c.weight * (cqttRef[i] ?? 0), 0) * 100) / 100
    : canCqtt || (cqttScored && allocatedTotal(items) === null)
      ? (cqttScored ? (unitForm ? unitScoreTotal(items, "cqtt") : cqttTaskTotal(items)) : null)
      : councilVisible ? allocatedTotal(items) : null;
  const update = (index: number, patch: Partial<Criterion>) =>
    onChange(items.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  return (
    <div className="relative isolate overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[1250px] text-left text-sm">
        <thead className="bg-muted text-xs text-foreground">
          <tr>
            {[
              "STT",
              "TT",
              "Mục tiêu nhiệm vụ/công việc",
              "Chỉ số đo lường KPI",
              "Phương pháp đo",
              "Đơn vị đo",
              "Tỷ trọng (%)",
            ].map((h) => (
              <th key={h} rowSpan={2} className={cn("px-2 py-3 font-medium", h === "STT" && "sticky left-0 z-20 w-12 min-w-12 max-w-12 bg-muted text-center", h === "TT" && "sticky left-12 z-20 w-12 min-w-12 max-w-12 bg-muted text-center", h === "Mục tiêu nhiệm vụ/công việc" && "sticky left-24 z-20 w-72 min-w-72 max-w-72 bg-muted shadow-[2px_0_0_0_var(--color-border)]", h === "Tỷ trọng (%)" && "text-center", (h === "Ngày bắt đầu" || h === "Ngày hoàn thành") && "whitespace-nowrap")}>
                {h === "Tỷ trọng (%)" ? <span className="inline-flex flex-col items-center justify-center whitespace-nowrap leading-snug"><span>Tỷ trọng</span><span>(%)</span></span> : h}{h === "Mục tiêu nhiệm vụ/công việc" && <span className="block font-normal italic">(Kết quả mong đợi đối với nhiệm vụ/công việc)</span>}{h === "Phương pháp đo" && <span className="block font-normal italic">(công thức hoặc mô tả cách tính)</span>}{h === "Đơn vị đo" && <span className="block font-normal italic">(số, số lượng, %, điểm, ...)</span>}
              </th>
            ))}
            {unitForm && <th rowSpan={2} className="min-w-36 px-2 py-3 text-center font-medium">{assignedTargetLabel}</th>}
            <th colSpan={3} className="border-b px-2 py-2 text-center font-medium">
              Các mức chỉ tiêu
            </th>
            {["Ngày bắt đầu", "Ngày hoàn thành"].map(h => <th key={h} rowSpan={2} className={cn("px-2 py-3 font-medium", h === "STT" && "sticky left-0 z-20 w-12 min-w-12 max-w-12 bg-muted text-center", h === "TT" && "sticky left-12 z-20 w-12 min-w-12 max-w-12 bg-muted text-center", h === "Mục tiêu nhiệm vụ/công việc" && "sticky left-24 z-20 w-72 min-w-72 max-w-72 bg-muted shadow-[2px_0_0_0_var(--color-border)]", h === "Tỷ trọng (%)" && "text-center", (h === "Ngày bắt đầu" || h === "Ngày hoàn thành") && "whitespace-nowrap")}>{h}</th>)}
            {!assignment && <th colSpan={3} className="border-b px-2 py-2 text-center font-medium">Đánh giá kết quả thực hiện mục tiêu nhiệm vụ/công việc</th>}
            {!assignment && <th rowSpan={2} className="px-2 py-3 text-center font-medium">Thao tác</th>}
          </tr>
          <tr>
            {["Tối thiểu (T - Threshold)", "Mong đợi (B - Base)", "Thách thức (S - Stretch)"].map((h) => (
              <th key={h} className="min-w-32 px-2 py-2 text-center align-top font-medium">
                <span className="block whitespace-nowrap">{h.slice(0, h.indexOf(" ("))}</span><span className="mt-1 block whitespace-nowrap font-normal">{h.slice(h.indexOf(" (") + 1)}</span>
              </th>
            ))}
            {[
              ...(assignment
                ? []
                : ["Kết quả thực hiện", "CBNV tự đánh giá (1-5)", ...(showCouncil ? ["CQTT đánh giá (1-5)"] : [cqttRef ? "QLTT đánh giá (1-5)" : canCqtt || (cqttScored && allocatedTotal(items) === null) ? "QLTT đánh giá (1-5)" : "QLTT đánh giá (1-5)"])]),
            ].map((h) => (
              <th key={h} aria-label={h} className={cn("px-2 py-3 font-medium", h.endsWith("(1-5)") && "relative w-32 min-w-32 text-center", ((canCouncil && h.startsWith("CQTT")) || (canCqtt && h.startsWith("QLTT"))) && "w-40 min-w-40", h === "Kết quả thực hiện" && "text-center")}>
                {h.endsWith("(1-5)") ? <span className="block">{h.startsWith("CBNV") ? "CBNV tự" : h.split(" ")[0]}<br />đánh giá<br /><span className="whitespace-nowrap">(Điểm 1-5)</span></span> : h}
                {canCouncil && h.startsWith("CQTT") && (
                  <Button type="button" variant="outline" size="icon" className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2" title="Sao chép điểm CBNV tự đánh giá" aria-label="Sao chép điểm CBNV tự đánh giá sang CQTT đánh giá"
                    onClick={() => onChange(items.map((c) => ({ ...c, council: c.self >= 1 ? c.self : c.council })))}><Copy className="h-4 w-4" /></Button>
                )}
                {canCqtt && h.startsWith("QLTT") && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2"
                    title="Sao chép điểm CBNV tự đánh giá"
                    aria-label="Sao chép điểm CBNV tự đánh giá"
                    onClick={() => onChange(items.map((c) => ({ ...c, cqtt: c.self || undefined })))}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                )}
              </th>
            ))}
 
          </tr>
        </thead>
        <tbody>
          {(unitForm
            ? (Object.entries(UNIT_SECTION_LABELS) as [string, string][]).map(([section, label]) => [section, label] as const)
            : [["A", "A. Nhiệm vụ trọng tâm"], ["B-I", "B.I. Mục tiêu theo chức năng"], ["B-II", "B.II. Kiểm soát ngành dọc"]] as const
          ).map(([group, label]) => (
            <GroupRows
              key={group}
              group={group}
              label={label}
              headerClassName={unitForm ? "bg-rose-50 text-red-600" : undefined}
              rows={items.map((c, i) => ({ c, i })).filter(({ c }) => unitForm ? c.unitSection === group : c.group === group)}
              assignment={assignment}
              unitForm={unitForm}
              canSelf={canSelf}
              canResult={canResult}
              canCqtt={canCqtt}
              showCouncil={showCouncil}
              canCouncil={canCouncil}
              councilVisible={councilVisible}
              cqttRef={cqttRef}
              update={update}
              onAddBonus={unitForm && group === "F" && canCqtt ? () => onChange([...items, { group: "B-I", unitSection: "F", goal: "Điểm cộng", kpi: "", method: "", unit: "", weight: 0, target: { t: "", b: "", s: "" }, result: "", self: 0 }]) : undefined}
              onDeleteBonus={unitForm && canCqtt ? (index) => onChange(items.filter((_, itemIndex) => itemIndex !== index)) : undefined}
              onOpenTask={onOpenTask}
            />
          ))}
          <tr className="bg-muted font-semibold">
            <td colSpan={6} className="p-3">
              Tổng tỷ trọng
            </td>
            <td className="text-center">{Math.round(items.reduce((s, c) => s + c.weight, 0) * 100)}%</td>
            {unitForm && <td />}
            <td colSpan={assignment ? 5 : 6} className="whitespace-nowrap px-3 text-right">{!assignment && "Tổng điểm (Ʃ Tỷ trọng * Điểm)"}</td>
            {!assignment && (
              <>
                <td className="px-3 text-center">{(unitForm ? unitTotalScore(items) : totalScore(items)).toFixed(2)}</td>
                {!showCouncil && <td className="px-3 text-center text-primary" data-testid="qltt-total">{qlttTotal?.toFixed(2) ?? "—"}</td>}
                {showCouncil && <td className="px-3 text-center font-semibold text-primary" data-testid="council-task-total">{allocatedTotal(items)?.toFixed(2) ?? "—"}</td>}
              </>
            )}
          </tr>
          {!assignment && (
            <tr className="border-t">
              <td colSpan={unitForm ? 15 : 14} className="px-3 py-3 text-right font-semibold">Xếp loại kết quả thực hiện mục tiêu nhiệm vụ</td>
              {!showCouncil && <td className="whitespace-nowrap px-3 py-3 font-semibold text-primary" data-testid="qltt-rating">
                {qlttTotal === null ? "—" : rating(qlttTotal).label}
              </td>}
              {showCouncil && <td className="whitespace-nowrap px-3 py-3 font-semibold text-primary" data-testid="council-task-rating">
                {allocatedTotal(items) === null ? "—" : rating(allocatedTotal(items)!).label}
              </td>}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
function GroupRows({
  group,
  label,
  headerClassName,
  rows,
  assignment,
  unitForm,
  canSelf,
  canResult,
  canCqtt,
  showCouncil,
  canCouncil,
  councilVisible,
  cqttRef,
  update,
  onAddBonus,
  onDeleteBonus,
  onOpenTask,
}: {
  group: string;
  onOpenTask?: ((index: number) => void) | undefined;
  cqttRef: (number | null)[] | null;
  label: string;
  headerClassName?: string | undefined;
  rows: { c: Criterion; i: number }[];
  assignment: boolean;
  unitForm: boolean;
  canSelf: boolean;
  canResult: boolean;
  canCqtt: boolean;
  councilVisible: boolean;
  showCouncil: boolean;
  canCouncil: boolean;
  update: (i: number, patch: Partial<Criterion>) => void;
  onAddBonus?: (() => void) | undefined;
  onDeleteBonus?: ((index: number) => void) | undefined;
}) {
  const date = (v: string | undefined) => (v ? v.split("-").reverse().join("/") : "—");
  const [bonusDrafts, setBonusDrafts] = useState<Record<string, string>>({});
  const updateBonusInput = (i: number, fieldName: "self" | "cqtt", raw: string) => {
    const key = `${i}-${fieldName}`;
    setBonusDrafts((drafts) => ({ ...drafts, [key]: raw }));
    if (raw === "" || raw === "." || raw.endsWith(".")) return;
    if (!/^\d*(\.\d{0,2})?$/.test(raw)) return;
    const value = Number(raw);
    if (Number.isFinite(value) && value >= 0 && value <= 5) update(i, fieldName === "self" ? { self: value } : { cqtt: value });
  };
  const subsections = UNIT_SUBSECTION_LABELS[group as UnitSection] ?? [];
  const subsectionOf = (criterion: Criterion) => criterion.unitSubsection ?? defaultUnitSubsection({ ...criterion, unitSection: criterion.unitSection });
  const orderedRows = unitForm && subsections.length
    ? subsections.flatMap((sub) => rows.filter(({ c }) => subsectionOf(c) === sub.key))
    : rows;
  return (
    <>
      <tr className={cn("bg-accent/50 text-primary", headerClassName)}>
          <td colSpan={assignment ? (unitForm ? 13 : 12) : (unitForm ? 17 : 16)} className="px-2 py-2 text-xs font-semibold">
          <div className="sticky left-0 w-fit max-w-[700px]">{label}</div>
        </td>
      </tr>
      {orderedRows.map(({ c, i }, groupIndex) => (
        <Fragment key={i}>
        {unitForm && subsectionOf(c) && orderedRows.findIndex(({ c: candidate }) => subsectionOf(candidate) === subsectionOf(c)) === groupIndex && <tr className="bg-yellow-100 text-slate-900"><td colSpan={assignment ? (unitForm ? 13 : 12) : (unitForm ? 17 : 16)} className="px-2 py-1.5 text-xs font-semibold"><div className="sticky left-0 w-fit px-6">{subsections.find((sub) => sub.key === subsectionOf(c))?.label}</div></td></tr>}
        <tr className="border-t">
          <td className="sticky left-0 z-10 w-12 min-w-12 max-w-12 bg-card px-3 py-3 text-center">{i + 1}</td><td className="sticky left-12 z-10 w-12 min-w-12 max-w-12 bg-card px-3 py-3 text-center">{groupIndex + 1}</td>
          <td className="sticky left-24 z-10 w-72 min-w-72 max-w-72 break-words bg-card px-3 py-3 font-medium shadow-[2px_0_0_0_var(--color-border)]">{unitForm && c.unitSection === "F" ? "Điểm cộng" : onOpenTask ? <button type="button" className="text-left text-primary underline-offset-2 hover:underline" title="Xem chi tiết nhiệm vụ" aria-label={`Xem chi tiết nhiệm vụ ${c.goal}`} onClick={() => onOpenTask(i)}>{c.goal}</button> : c.goal}</td>
          {unitForm && c.unitSection === "F" ? <td colSpan={4} className="px-3 text-center text-muted-foreground">—</td> : <>
          <td className="px-2">
            <input
              aria-label={`Chỉ số đo lường KPI mục tiêu ${i + 1}`}
              readOnly
              value={c.kpi}
              className={fieldClass + " my-2 w-44"}
            />
          </td>
          <td className="px-2">
            <input
              aria-label={`Phương pháp đo mục tiêu ${i + 1}`}
              readOnly
              value={c.method ?? ""}
              placeholder="Công thức / cách tính"
              className={fieldClass + " my-2 w-40"}
            />
          </td>
          <td className="px-2">
            <input
              aria-label={`Đơn vị đo mục tiêu ${i + 1}`}
              readOnly
              value={c.unit}
              className={fieldClass + " my-2 w-24"}
            />
          </td>
          <td className="px-3 text-center">{Math.round(c.weight * 100)}%</td></>}
          {unitForm && <td className="px-3 text-center">{c.assignedTarget || "—"}</td>}
          <td className="px-3 text-center">{c.target.t}</td>
          <td className="px-3 text-center">{c.target.b}</td>
          <td className="px-3 text-center">{c.target.s}</td>
          <td className="whitespace-nowrap px-3 text-center">{date(c.startDate)}</td>
          <td className="whitespace-nowrap px-3 text-center">{date(c.endDate)}</td>
          {!assignment && (
            <>
              <td className="px-3">
                {canResult || (unitForm && c.unitSection === "F" && canCqtt) ? (
                  <textarea
                    aria-label={`Kết quả thực hiện mục tiêu ${i + 1}`}
                    rows={1}
                    className="my-2 h-9 min-w-48 rounded-md border px-2 py-1.5"
                    placeholder={unitForm && c.unitSection === "F" ? "Nhập giải trình điểm cộng" : undefined}
                    value={c.result}
                    onChange={(e) => update(i, { result: e.target.value })}
                  />
                ) : (
                  <input
                    aria-label={`Kết quả thực hiện mục tiêu ${i + 1}`}
                    readOnly
                    value={c.result}
                    className={fieldClass + " my-2 min-w-48"}
                  />
                )}
              </td>
              <td className="px-3 text-center">
                {canSelf && !(unitForm && c.unitSection === "F") ? (
                  unitForm && c.unitSection === "F" ? <input
                    aria-label={`Điểm cộng CBNV tự đánh giá ${i + 1}`}
                    className={fieldClass + " my-2 w-28 min-w-28 text-center"}
                    type="number"
                    min={0}
                    max={5}
                    step={0.01}
                    value={bonusDrafts[`${i}-self`] ?? String(c.self)}
                    onChange={(e) => updateBonusInput(i, "self", e.target.value)}
                    onBlur={() => setBonusDrafts((drafts) => ({ ...drafts, [`${i}-self`]: String(c.self) }))}
                  /> : <select
                    aria-label={`Tự đánh giá mục tiêu ${i + 1}`}
                    className={fieldClass + " text-center"}
                    value={c.self}
                    onChange={(e) => update(i, { self: Number(e.target.value) })}
                  >
                    {unitForm && c.unitSection === "F" ? [0, 1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    )) : <><option value={0}>—</option>{[1, 2, 3, 4, 5].map((n) => (
                      <option key={n}>{n}</option>
                    ))}</>}
                  </select>
                ) : (
                  c.self || "—"
                )}
              </td>
              {showCouncil ? null : canCqtt ? (
                <td className="px-3 text-center">
                  {unitForm && c.unitSection === "F" ? <input aria-label={`Điểm cộng QLTT đánh giá mục tiêu ${i + 1}`} className={fieldClass + " my-2 w-28 min-w-28 text-center"} type="text" inputMode="decimal" value={bonusDrafts[`${i}-cqtt`] ?? (c.cqtt == null ? "" : String(c.cqtt))} onChange={event => updateBonusInput(i, "cqtt", event.target.value)} onBlur={() => { const raw = bonusDrafts[`${i}-cqtt`] ?? ""; if (/^\d*(\.\d{0,2})?$/.test(raw) && raw !== "") update(i, { cqtt: Number(raw) }); setBonusDrafts((drafts) => ({ ...drafts, [`${i}-cqtt`]: c.cqtt == null ? "" : String(c.cqtt) })); }} /> : <select aria-label={`QLTT đánh giá mục tiêu ${i + 1}`} className={fieldClass + " my-2 w-28 min-w-28 text-center"} value={c.cqtt ?? ""} onChange={event => update(i, { cqtt: event.target.value === "" ? undefined : Number(event.target.value) })}><option value="">Chọn điểm</option>{c.cqtt !== undefined && !Number.isInteger(c.cqtt) && <option value={c.cqtt}>{c.cqtt}</option>}{[1, 2, 3, 4, 5].map(score => <option key={score} value={score}>{score}</option>)}</select>}
                </td>
              ) : (
                <td
                  className="px-3 text-center font-medium text-primary"
                  aria-label={cqttRef ? `QLTT đánh giá ${i + 1}` : `Điểm phân bổ mục tiêu ${i + 1}`}
                  title={cqttRef ? "Điểm CQTT đã đánh giá cho công việc (tham chiếu)" : undefined}
                >
                  {cqttRef ? (cqttRef[i] == null ? "—" : String(Math.round(cqttRef[i]! * 100) / 100)) : !councilVisible ? "—" : c.council !== undefined ? String(Math.round(c.council * 100) / 100) : (c.cqtt ?? "—")}
                </td>
              )}
              {showCouncil && <td className="px-3 text-center">
                {canCouncil ? <select aria-label={`CQTT đánh giá mục tiêu ${i+1}`} className={fieldClass + " my-2 w-28 min-w-28 text-center"} value={c.council ?? ""} onChange={event => update(i, { council: event.target.value === "" ? undefined : Number(event.target.value) })}><option value="">Chọn điểm</option>{c.council !== undefined && !Number.isInteger(c.council) && <option value={c.council}>{c.council}</option>}{[1, 2, 3, 4, 5].map(score => <option key={score} value={score}>{score}</option>)}</select>
                  : c.council?.toFixed(2) ?? "—"}
              </td>}
            </>
          )}
          {!assignment && <td className="px-2 text-center">{unitForm && c.unitSection === "F" && canCqtt && onDeleteBonus && <Button type="button" variant="ghost" size="icon" title="Xóa điểm cộng" aria-label={`Xóa điểm cộng ${i + 1}`} onClick={() => onDeleteBonus(i)}><Trash2 className="size-4 text-destructive" /></Button>}</td>}
        </tr>
        </Fragment>
      ))}
      {onAddBonus && <tr><td colSpan={assignment ? (unitForm ? 13 : 12) : (unitForm ? 17 : 16)} className="border-t bg-card py-2"><div className="sticky left-0 w-fit px-3"><Button type="button" variant="outline" size="sm" onClick={onAddBonus}><Plus />Thêm điểm cộng</Button></div></td></tr>}
    </>
  );
}
