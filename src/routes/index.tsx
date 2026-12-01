import { toast } from "sonner";
import { matchesAdvancedSearch } from "@/lib/evaluation-search";
import { TaskScoringView } from "@/components/TaskScoringView";
import { ListPagination } from "@/components/ListPagination";
import { EditIcon, FilterIcon } from "@/components/icons";
import { CEO_FILTERS, ceoStatus, type CeoFilter } from "@/lib/ceo-filter";
import { COUNCIL_FILTERS, councilStatus, type CouncilFilter } from "@/lib/council-filter";
import { cqttStatus, type CqttStatus } from "@/lib/cqtt-filter";
import { officeAggregationStatus, officeSubmissionSummary, supportOfficeStatus, supportStatus, type OfficeStatus, type SupportStatus } from "@/lib/office-filter";
import { CURRENT_USER, canActOnSelf, canSubmitEvaluation } from "@/lib/users";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Check,
  BarChart3,
  ClipboardCheck,
  Eye,
  KanbanSquare,
  MessageSquarePlus,
  List,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ChevronUp,
} from "lucide-react";
import { AppShell, StatusPill, toneBoxColor } from "@/components/AppShell";
import { BLOCKS, DEFAULT_NOTIFICATIONS, councilConfirmers, slaFor, slaLabel } from "@/lib/workflow";
import {
  ASSIGNING_UNIT,
  isSupportCommenter,
  isSupportRole,
  visibleBlockForRole,
  visibleStagesForRole,
  STATUS,
  MAIN_STEPS,
  mainStage,
  mainStageOf,
  canConfigureWorkflow,
  isPerformerRole,
  roleOf,
  statusLabelOf,
  statusToneOf,
  selfEditable,
  templateResult,
  cqttTotal,
  unitScoreTotal,
  rating,
  allocatedTotal,
  cqttTaskTotal,
  cqttTasksComplete,
  cqttScoredCount,
  cqttSummarizable,
  cqttInSummary,
  recipientSubmissionSummary,
  officeInSummary,
  totalScore,
  type Step,
  type Evaluation,
} from "@/lib/evaluation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { AggregateForm } from "@/components/AggregateForm";
import { useEvaluations } from "@/components/evaluation-context";

// ponytail: tạm ẩn tab Phụ lục Kết quả, đổi thành true khi có nghiệp vụ dùng lại (code vẫn giữ nguyên).
const SHOW_APPENDIX_TAB = false;
/** Tổng hợp KPI (Ki) và Phụ lục chỉ có dữ liệu khi CQTT đã hoàn tất rà soát và gửi CQTT. */
const KI_DATA_STEPS: Step[] = ["council", "council_adjust", "ceo", "approved", "dispatch", "sign", "done"];
const hasKiData = (e: Evaluation) => KI_DATA_STEPS.includes(e.step) || (e.step === "custom" && e.councilScore !== undefined) || (e.block === "Khối Đơn vị" && e.step === "office" && e.officeSummarized === true);
const FILTER_STEPS = MAIN_STEPS;
const CQDV_RESPONSE_FILTER = "cqdv_response";
const CQDV_BCL_REVIEWED_FILTER = "cqdv_bcl_reviewed";
const STRATEGY_REVIEWED_FILTER = "strategy_reviewed";
const STRATEGY_SIGNING_FILTER = "strategy_signing";
const STRATEGY_SIGNED_FILTER = "strategy_signed";
const listStage = (e: Evaluation) => e.step === "response" || e.step === "council_adjust" ? e.step : mainStageOf(e);
const isCqdvResponse = (e: Evaluation) => e.block === "Khối Đơn vị" && e.step === "self" && e.officeReturnPending === true;
const unitReviewScored = (e: Evaluation) => e.criteria.length > 0 && e.criteria.every((c) => c.unitSection === "F" || c.cqtt !== undefined);

export const Route = createFileRoute("/")({
  // cqtt: mở sẵn bộ lọc của CQTT (vd. sau khi Hoàn tất đánh giá → "report").
  validateSearch: (search: Record<string, unknown>): { cqtt?: CqttStatus; council?: CouncilFilter; view?: "list" | "kpi" | "ki" | "dashboard" | "appendix"; block?: "all" | "Khối Cơ quan" | "Khối Đơn vị" } => ({
    ...(["pending", "report", "waiting", "submitted"].includes(search["cqtt"] as string) ? { cqtt: search["cqtt"] as CqttStatus } : {}),
    ...(COUNCIL_FILTERS.some(f => f.key === search["council"]) ? { council: search["council"] as CouncilFilter } : {}),
    ...(["list", "kpi", "ki", "dashboard", "appendix"].includes(search["view"] as string) ? { view: search["view"] as "list" | "kpi" | "ki" | "dashboard" | "appendix" } : {}),
    ...(["all", "Khối Cơ quan", "Khối Đơn vị"].includes(search["block"] as string) ? { block: search["block"] as "all" | "Khối Cơ quan" | "Khối Đơn vị" } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Đánh giá nhiệm vụ – vOffice" },
      {
        name: "description",
        content: "Danh sách phiếu đánh giá kết quả thực hiện nhiệm vụ theo kỳ.",
      },
      { property: "og:title", content: "Đánh giá nhiệm vụ – vOffice" },
      {
        property: "og:description",
        content: "Danh sách phiếu đánh giá kết quả thực hiện nhiệm vụ theo kỳ.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState("");
  async function refresh() {
    setRefreshing(true);
    setRefreshMessage("");
    try { await router.invalidate(); setRefreshMessage("Đã làm mới màn hình."); }
    catch { setRefreshMessage("Chưa thể làm mới. Vui lòng thử lại."); }
    finally { setRefreshing(false); }
  }
  const { evaluations, previewRole, createCouncilSummary, workflows, summarizeCqtt, summarizeOffice, sendToSupport, updateEvaluation } = useEvaluations();
  const search = Route.useSearch();
  const [officeNotice, setOfficeNotice] = useState("");
  const [sentToSupport, setSentToSupport] = useState(false);
  // Danh sách: xem theo phiếu (mặc định) hoặc theo nhiệm vụ để chấm ngang hàng giữa các cơ quan/đơn vị.
  const [listMode, setListMode] = useState<"form" | "task">("form");
  const [cqttError, setCqttError] = useState("");
  const [cqttNotice, setCqttNotice] = useState("");
  const [view, setView] = useState<"list" | "kpi" | "ki" | "dashboard" | "appendix">(search.view ?? (previewRole === "office" ? "kpi" : "list"));
  const [block, setBlock] = useState<"all" | "Khối Cơ quan" | "Khối Đơn vị">(search.block ?? "all");
  useEffect(() => {
    if (search.view) setView(search.view);
    if (search.block) setBlock(search.block);
  }, [search.view, search.block]);
  // Các phòng/ban trong Tổ giúp việc được xem Tổng hợp đánh giá; Ban Chiến lược vẫn giữ luồng riêng cho Khối Đơn vị.
  // Ban Chiến lược có luồng thẩm định riêng cho Khối Đơn vị, không dùng bộ lọc “chỉ cho ý kiến”.
  const commenter = isSupportCommenter(previewRole);
  const cqctUnitReadOnly = previewRole === "politics" && (search.block === "Khối Đơn vị" || block === "Khối Đơn vị");
  // Bộ phận xác nhận Tổng hợp KI (mặc định Cơ quan Chính trị) có thêm tab Tổng hợp KPI để xác nhận cả lô.
  const confirmer = !cqctUnitReadOnly && commenter && BLOCKS.some((b) => councilConfirmers(b).includes(previewRole));
  const canViewUnitKpi = cqctUnitReadOnly;
  const canViewSupportSummary = ["politics", "hr", "support_strategy"].includes(previewRole) && !cqctUnitReadOnly;
  const activeView = isPerformerRole(previewRole) || (commenter && !((confirmer || canViewUnitKpi || canViewSupportSummary) && (view === "ki" || view === "kpi"))) ? "list" : view;
  const [period, setPeriod] = useState("Quý III/2026");
  const [filter, setFilter] = useState<Set<string>>(new Set([...FILTER_STEPS.map((s) => s.key), CQDV_RESPONSE_FILTER, CQDV_BCL_REVIEWED_FILTER, STRATEGY_REVIEWED_FILTER, STRATEGY_SIGNING_FILTER, STRATEGY_SIGNED_FILTER]));
  // Đổi vai trò phải làm mới bộ lọc theo phạm vi mới; đặc biệt CQĐV luôn nhìn thấy
  // các phiếu BCL đã gửi điều chỉnh với trạng thái "Chờ CQĐV phản hồi".
  useEffect(() => {
    setFilter(new Set([...FILTER_STEPS.map((s) => s.key), CQDV_RESPONSE_FILTER, CQDV_BCL_REVIEWED_FILTER, STRATEGY_REVIEWED_FILTER, STRATEGY_SIGNING_FILTER, STRATEGY_SIGNED_FILTER]));
    setShowRecipientUnsentOnly(false);
  }, [previewRole]);
  const [selectedBatch, setSelectedBatch] = useState<string | undefined>();
  const [ceoFilter, setCeoFilter] = useState<CeoFilter>("pending");
  const [councilFilter, setCouncilFilter] = useState<CouncilFilter>(Route.useSearch().council ?? "pending");
  const { cqtt: cqttSearch } = Route.useSearch();
  const [cqttFilter, setCqttFilter] = useState<CqttStatus>(cqttSearch ?? "pending");
  const [officeStatus, setOfficeStatus] = useState<OfficeStatus>("pending");
  const [supportFilter, setSupportFilter] = useState<SupportStatus>("pending");
  const [showRecipientUnsentOnly, setShowRecipientUnsentOnly] = useState(false);
  const [unitFilter, setUnitFilter] = useState("");
  const [kiFilter, setKiFilter] = useState("");
  const emptyAdvanced = { employeeId: "", owner: "", block: "", status: "", id: "" };
  const [extraFilter, setExtraFilter] = useState(emptyAdvanced);
  const [draftExtra, setDraftExtra] = useState(emptyAdvanced);
  const advancedCount = Number(!!unitFilter) + Number(!!kiFilter) + Object.values(extraFilter).filter(Boolean).length;
  // Tìm kiếm nâng cao theo VOffice: mở ngay trong trang, chọn điều kiện rồi bấm Tìm kiếm mới áp dụng.
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [draftUnit, setDraftUnit] = useState("");
  const [draftKi, setDraftKi] = useState("");
  const [q, setQ] = useState("");
  const roleBlock = visibleBlockForRole(previewRole);
  const roleStages = visibleStagesForRole(previewRole);
  const strategyUnitInbox = previewRole === "strategy";
  const visibleFilterSteps = roleStages ? FILTER_STEPS.filter((step) => roleStages.includes(step.key)) : previewRole === "strategy" ? FILTER_STEPS.filter((step) => step.key === "office") : FILTER_STEPS;
  const effectiveBlock = roleBlock ?? block;
  // CQTT tách riêng hai luồng: Khối Cơ quan được chấm/tổng hợp; Khối Đơn vị
  // chỉ nhận kết quả sau khi phiếu đã được trình ký.
  const cqttUnitResultInbox = previewRole === "cqtt" && effectiveBlock === "Khối Đơn vị";
  const cqttResultInbox = ["cqtt", "council", "office", "politics"].includes(previewRole) && (activeView === "ki" || cqttUnitResultInbox);
  const officeSummary = officeSubmissionSummary(evaluations, period, effectiveBlock, unitFilter);
  const rows = useMemo(
    () =>
      evaluations.filter(
        (e) =>
          e.period === period &&
          (showRecipientUnsentOnly && previewRole === "strategy"
            ? e.block === "Khối Đơn vị" && e.step === "self"
            : showRecipientUnsentOnly && previewRole === "support_office"
            ? e.block === "Khối Cơ quan" && ["self", "office"].includes(e.step)
            : cqttUnitResultInbox && e.block === "Khối Đơn vị" && !!e.unitResultSentAt
            ? true
            // Ban Chiến lược chỉ nhận các phiếu Khối Đơn vị đã gửi sang BCL thẩm định.
            : strategyUnitInbox
            ? e.block === "Khối Đơn vị" && ((e.step === "office" && (filter.has(STRATEGY_REVIEWED_FILTER) && e.officeSummarized || filter.has("office") && !e.officeSummarized)) || (e.bclSigningStatus === "pending" && filter.has(STRATEGY_SIGNING_FILTER)) || (e.bclSigningStatus === "approved" && filter.has(STRATEGY_SIGNED_FILTER)))
            : (e.step === "custom" && !isPerformerRole(previewRole) && roleOf(e) === previewRole
              ? (previewRole === "office" || previewRole === "support_office" ? officeStatus : previewRole === "cqtt" ? cqttFilter : previewRole === "council" ? councilFilter : ceoFilter) === "pending"
              : commenter ? supportStatus(e, previewRole) === supportFilter : previewRole === "support_office" ? supportOfficeStatus(e) === officeStatus : previewRole === "office" ? officeAggregationStatus(e) === officeStatus : previewRole === "cqtt" ? cqttStatus(e) === cqttFilter : previewRole === "council" ? councilStatus(e.step, !!e.councilReviewed) === councilFilter : previewRole === "ceo" ? ceoStatus(e.step) === ceoFilter : roleStages ? roleStages.includes(listStage(e)) && (previewRole !== "cqdv" || filter.has(isCqdvResponse(e) ? CQDV_RESPONSE_FILTER : e.step === "office" && e.officeSummarized ? CQDV_BCL_REVIEWED_FILTER : listStage(e))) : filter.has(listStage(e)))) &&
          (strategyUnitInbox || effectiveBlock === "all" || e.block === effectiveBlock) &&
          (!unitFilter || e.unit === unitFilter) &&
          matchesAdvancedSearch(e, extraFilter) &&
          (!kiFilter || (kiFilter === "unrated" ? !e.ki : (e.approvedKi ?? e.ki) === kiFilter)) &&
          `${e.unit} ${e.owner} ${ASSIGNING_UNIT.name}`.toLowerCase().includes(q.toLowerCase()),
      ),
    [evaluations, period, filter, effectiveBlock, q, previewRole, roleStages, commenter, strategyUnitInbox, cqttResultInbox, officeStatus, supportFilter, cqttFilter, councilFilter, ceoFilter, unitFilter, kiFilter, extraFilter, showRecipientUnsentOnly],
  );
  const [pageSize, setPageSize] = useState(10);
  const scope = JSON.stringify([previewRole, activeView, period, [...filter], effectiveBlock, q, officeStatus, supportFilter, cqttFilter, councilFilter, ceoFilter, unitFilter, kiFilter, extraFilter, pageSize]);
  const [pagination, setPagination] = useState({ scope, page: 1 });
  const page = pagination.scope === scope ? Math.min(pagination.page, Math.max(1, Math.ceil(rows.length / pageSize))) : 1;
  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);
  const selectedRoleStatus = commenter ? supportFilter : previewRole === "office" || previewRole === "support_office" ? officeStatus : previewRole === "cqtt" ? cqttFilter : previewRole === "council" ? councilFilter : ceoFilter;
  const roleStatus = (e: Evaluation) => commenter ? supportStatus(e, previewRole) : previewRole === "support_office" ? supportOfficeStatus(e) : e.step === "custom" && roleOf(e) === previewRole ? "pending" : previewRole === "office" ? officeAggregationStatus(e) : previewRole === "cqtt" ? cqttStatus(e) : previewRole === "council" ? councilStatus(e.step, !!e.councilReviewed) : ceoStatus(e.step);
  const roleStatusOptions = (commenter ? [{ key: "pending", label: "Chờ cho ý kiến" }, { key: "commented", label: "Đã xác nhận / cho ý kiến" }, { key: "sent", label: "Đã gửi CQTT" }] : previewRole === "support_office" ? [{ key: "pending", label: "Chờ thẩm định" }, { key: "reviewed", label: "Đã thẩm định" }, { key: "completed", label: "Đã gửi CQTT" }] : previewRole === "office" ? [{ key: "pending", label: "Chờ thẩm định" }, { key: "completed", label: "Đã gửi tổ giúp việc" }] : previewRole === "cqtt" ? [{ key: "pending", label: "Chờ CQTT đánh giá" }, { key: "report", label: "Đã hoàn tất đánh giá" }, { key: "waiting", label: "Chờ CQ/CQĐV phản hồi" }, { key: "submitted", label: "Đã trình CQTT" }] : previewRole === "council" ? COUNCIL_FILTERS : CEO_FILTERS).map(option => ({ ...option, tone: option.key === "approved" || option.key === "completed" || option.key === "reviewed" || option.key === "report" || option.key === "commented" || option.key === "sent" ? "success" as const : option.key === "adjustment" || option.key === "waiting" ? "warning" as const : "info" as const }));
  const supportSummaryRows = canViewSupportSummary && activeView === "kpi"
    ? evaluations.filter((e) => e.period === period && e.block === "Khối Cơ quan" && e.step === "support" && e.supportReviewed)
    : previewRole === "support_office" && activeView === "kpi"
    ? evaluations.filter((e) => e.period === period && e.block === "Khối Cơ quan" && e.step === "support" && e.supportReviewed)
    : rows;
  const aggregateRows = activeView === "kpi" && (previewRole === "support_office" || canViewSupportSummary)
    ? supportSummaryRows.filter((e) => e.block === "Khối Cơ quan")
    : rows;
  const changeRoleStatus = (value: string) => { setSelectedBatch(undefined); setOfficeNotice(""); if (commenter) setSupportFilter(value as SupportStatus); else if (previewRole === "office" || previewRole === "support_office") setOfficeStatus(value as OfficeStatus); else if (previewRole === "cqtt") setCqttFilter(value as CqttStatus); else if (previewRole === "council") setCouncilFilter(value as CouncilFilter); else setCeoFilter(value as CeoFilter); };
  const toggle = (k: string) =>
    setFilter((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  return (
    <AppShell
      crumbs={<span>Đánh giá</span>}
      title="Đánh giá nhiệm vụ"
      actions={
        <>
          {canConfigureWorkflow(previewRole) && <Button variant="outline" className="h-10" asChild><Link to="/cau-hinh-luong-duyet"><Settings className="h-4 w-4" />Cấu hình luồng duyệt</Link></Button>}
          <Button variant="outline" size="icon" className="h-10 w-10" title="Làm mới" aria-label="Làm mới" disabled={refreshing} onClick={refresh}><RefreshCw className={refreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"} /></Button>
          {/* Chỉ CQĐV/CQ được tạo phiếu đánh giá. */}
          {isPerformerRole(previewRole) && (
            <Button className="h-10" asChild>
              <Link to="/tao-danh-gia"><Plus />Tạo đánh giá</Link>
            </Button>
          )}
          {/* Nút thao tác chính theo vai trò, đặt bên phải cùng các nút khác. */}
          {previewRole === "ceo" && activeView === "list" && <Button variant="outline" className="h-10" disabled={!rows.length} onClick={() => setView("ki")}><BarChart3 />Xem tổng hợp Ki</Button>}
        </>
      }
    >
      {refreshMessage && <p role="status" className="mb-3 text-sm text-muted-foreground">{refreshMessage}</p>}
      {officeNotice && (activeView === "kpi" || activeView === "ki") && <p role="status" className="mb-3 rounded-md border border-success/40 bg-success-soft px-3 py-2 text-sm text-success">{officeNotice}</p>}
      <div
        className="mb-4 flex flex-wrap gap-1 border-b"
        role="tablist"
        aria-label="Biểu mẫu đánh giá"
      >
        {(
          [
            ["list", "Danh sách"],
            ["kpi", "Tổng hợp đánh giá"],
            ["ki", previewRole === "strategy" ? "Tổng hợp KI" : "Tổng hợp KPI"],
            ["dashboard", "Dashboard"],
            ["appendix", "Phụ lục Kết quả"],
          ] as const
        )
          .filter(([key]) => ((!isPerformerRole(previewRole) && !commenter) || key === "list" || ((confirmer || canViewUnitKpi) && key === "ki") || (canViewSupportSummary && key === "kpi")) && (previewRole !== "strategy" || key !== "kpi" || canViewSupportSummary) && (key !== "dashboard" || previewRole === "strategy") && (SHOW_APPENDIX_TAB || key !== "appendix"))
          .map(([key, label]) => (
            <button
              role="tab"
              aria-selected={activeView === key}
              key={key}
              onClick={() => { setSelectedBatch(undefined); setCqttNotice(""); setView(key); }}
              className={cn(
                "px-4 py-3 text-sm",
                activeView === key
                  ? "border-b-2 border-primary font-medium text-primary"
                  : "text-muted-foreground",
              )}
            >
              {label}
            </button>
          ))}
      </div>

      <div className="flex gap-4">
        <aside className="w-52 shrink-0 rounded-lg bg-muted/60 p-4 text-sm xl:w-60">
          <div className="mb-3 font-medium">Kỳ đánh giá</div>
          <select
            aria-label="Kỳ đánh giá"
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            className="mb-5 w-full rounded-md border bg-card px-3 py-2"
          >
            {Array.from(
              new Set([
                "Quý III/2026",
                "Quý II/2026",
                ...evaluations.map((evaluation) => evaluation.period),
              ]),
            ).map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
          {["office", "support_office", "cqtt", "council", "ceo"].includes(previewRole) || commenter ? <>
            <div className="mb-3 border-b pb-3 font-medium">Trạng thái</div>
            <div className="space-y-4">{roleStatusOptions.map(option => <label key={option.key} className="flex cursor-pointer items-center gap-2 text-foreground">
              <span className="relative grid size-5 shrink-0 place-items-center"><input type="checkbox" checked={selectedRoleStatus === option.key} onChange={() => changeRoleStatus(option.key)} style={{ "--box": toneBoxColor[option.tone] } as React.CSSProperties} className="peer size-5 cursor-pointer appearance-none rounded-md border border-body bg-card checked:border-[var(--box)] checked:bg-[var(--box)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" /><Check aria-hidden strokeWidth={3} className="pointer-events-none absolute size-3.5 text-white opacity-0 peer-checked:opacity-100" /></span>
              <span>{option.label}</span><span className="ml-auto text-xs text-muted-foreground">{evaluations.filter(e => e.period === period && (effectiveBlock === "all" || e.block === effectiveBlock) && roleStatus(e) === option.key).length}</span>
            </label>)}</div>
          </> : <>
          <div className="mb-3 border-b pb-3 font-medium">{isPerformerRole(previewRole) ? "Trạng thái" : "Bước xử lý"}</div>
          <div className="space-y-4">
            {visibleFilterSteps.map((s) => (
              <label key={s.key} className="flex cursor-pointer items-center gap-2 text-foreground">
                {/* Ô tích kiểu VOffice: 20×20, bo 6px; tích thì tô màu của trạng thái, chưa tích viền xám đậm. */}
                <span className="relative grid size-5 shrink-0 place-items-center">
                  <input
                    type="checkbox"
                    checked={filter.has(s.key)}
                    onChange={() => toggle(s.key)}
                    style={{ "--box": toneBoxColor[STATUS[s.key].tone] } as React.CSSProperties}
                    className="peer size-5 cursor-pointer appearance-none rounded-md border border-body bg-card checked:border-[var(--box)] checked:bg-[var(--box)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  />
                  <Check aria-hidden strokeWidth={3} className="pointer-events-none absolute size-3.5 text-white opacity-0 peer-checked:opacity-100" />
                </span>
                <span>{s.key === "office" && previewRole === "cqdv" ? "BCL đang thẩm định" : s.key === "office" && previewRole === "strategy" ? "BCL thẩm định" : s.label}</span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {
                    evaluations.filter((e) => e.period === period && (effectiveBlock === "all" || e.block === effectiveBlock) && mainStageOf(e) === s.key && !(previewRole === "cqdv" && s.key === "self" && isCqdvResponse(e)) && !(previewRole === "cqdv" && s.key === "office" && e.officeSummarized && !e.directorSigningStatus) && !(previewRole === "strategy" && s.key === "office" && e.officeSummarized))
                      .length
                  }
                </span>
              </label>
            ))}
            {previewRole === "cqdv" && (
              <label className="flex cursor-pointer items-center gap-2 text-foreground">
                <span className="relative grid size-5 shrink-0 place-items-center"><input type="checkbox" checked={filter.has(CQDV_BCL_REVIEWED_FILTER)} onChange={() => toggle(CQDV_BCL_REVIEWED_FILTER)} style={{ "--box": toneBoxColor["success"] } as React.CSSProperties} className="peer size-5 cursor-pointer appearance-none rounded-md border border-body bg-card checked:border-[var(--box)] checked:bg-[var(--box)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" /><Check aria-hidden strokeWidth={3} className="pointer-events-none absolute size-3.5 text-white opacity-0 peer-checked:opacity-100" /></span>
                <span>BCL đã thẩm định</span>
                <span className="ml-auto text-xs text-muted-foreground">{evaluations.filter((e) => e.period === period && e.block === "Khối Đơn vị" && e.step === "office" && e.officeSummarized && !e.directorSigningStatus).length}</span>
              </label>
            )}
            {previewRole === "cqdv" && (
              <label className="flex cursor-pointer items-center gap-2 text-foreground">
                <span className="relative grid size-5 shrink-0 place-items-center">
                  <input
                    type="checkbox"
                    checked={filter.has(CQDV_RESPONSE_FILTER)}
                    onChange={() => toggle(CQDV_RESPONSE_FILTER)}
                    style={{ "--box": toneBoxColor["warning"] } as React.CSSProperties}
                    className="peer size-5 cursor-pointer appearance-none rounded-md border border-body bg-card checked:border-[var(--box)] checked:bg-[var(--box)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  />
                  <Check aria-hidden strokeWidth={3} className="pointer-events-none absolute size-3.5 text-white opacity-0 peer-checked:opacity-100" />
                </span>
                <span>Chờ CQĐV phản hồi</span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {evaluations.filter((e) => e.period === period && (effectiveBlock === "all" || e.block === effectiveBlock) && isCqdvResponse(e)).length}
                </span>
              </label>
            )}
            {previewRole === "strategy" && (
              <label className="flex cursor-pointer items-center gap-2 text-foreground">
                <span className="relative grid size-5 shrink-0 place-items-center">
                  <input
                    type="checkbox"
                    checked={filter.has(STRATEGY_REVIEWED_FILTER)}
                    onChange={() => toggle(STRATEGY_REVIEWED_FILTER)}
                    style={{ "--box": toneBoxColor["success"] } as React.CSSProperties}
                    className="peer size-5 cursor-pointer appearance-none rounded-md border border-body bg-card checked:border-[var(--box)] checked:bg-[var(--box)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  />
                  <Check aria-hidden strokeWidth={3} className="pointer-events-none absolute size-3.5 text-white opacity-0 peer-checked:opacity-100" />
                </span>
                <span>BCL đã thẩm định</span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {evaluations.filter((e) => e.period === period && e.block === "Khối Đơn vị" && e.step === "office" && e.officeSummarized && e.bclSigningStatus !== "pending").length}
                </span>
              </label>
            )}
            {previewRole === "strategy" && (
              <label className="flex cursor-pointer items-center gap-2 text-foreground">
                <span className="relative grid size-5 shrink-0 place-items-center"><input type="checkbox" checked={filter.has(STRATEGY_SIGNED_FILTER)} onChange={() => toggle(STRATEGY_SIGNED_FILTER)} style={{ "--box": toneBoxColor["success"] } as React.CSSProperties} className="peer size-5 cursor-pointer appearance-none rounded-md border border-body bg-card checked:border-[var(--box)] checked:bg-[var(--box)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" /><Check aria-hidden strokeWidth={3} className="pointer-events-none absolute size-3.5 text-white opacity-0 peer-checked:opacity-100" /></span>
                <span>Đã trình ký</span>
                <span className="ml-auto text-xs text-muted-foreground">{evaluations.filter((e) => e.period === period && e.block === "Khối Đơn vị" && e.bclSigningStatus === "approved").length}</span>
              </label>
            )}
            {previewRole === "strategy" && (
              <label className="flex cursor-pointer items-center gap-2 text-foreground">
                <span className="relative grid size-5 shrink-0 place-items-center"><input type="checkbox" checked={filter.has(STRATEGY_SIGNING_FILTER)} onChange={() => toggle(STRATEGY_SIGNING_FILTER)} style={{ "--box": toneBoxColor["info"] } as React.CSSProperties} className="peer size-5 cursor-pointer appearance-none rounded-md border border-body bg-card checked:border-[var(--box)] checked:bg-[var(--box)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" /><Check aria-hidden strokeWidth={3} className="pointer-events-none absolute size-3.5 text-white opacity-0 peer-checked:opacity-100" /></span>
                <span>Đang trình ký CV</span>
                <span className="ml-auto text-xs text-muted-foreground">{evaluations.filter((e) => e.period === period && e.block === "Khối Đơn vị" && e.bclSigningStatus === "pending").length}</span>
              </label>
            )}
          </div>
          </>}
        </aside>

        <div className="min-w-0 flex-1">
          <div className={"mb-3 flex flex-wrap items-center gap-3 " + (previewRole === "council" && activeView === "ki" ? "sticky top-0 z-40 bg-card py-2" : "")}>
            {activeView === "dashboard" ? null : <>
              <div className="flex h-9 w-80 min-w-0 items-center gap-2 rounded-md border border-input bg-card px-3 shadow-xs focus-within:border-primary">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Người thực hiện / Đơn vị"
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
              </div>
              <span aria-hidden className="h-9 w-px bg-border" />
              <Button
                variant="outline"
                size="icon"
                title="Tìm kiếm nâng cao"
                aria-label="Tìm kiếm nâng cao"
                aria-expanded={advancedOpen}
                onClick={() => { if (!advancedOpen) { setDraftUnit(unitFilter); setDraftKi(kiFilter); setDraftExtra(extraFilter); } setAdvancedOpen(!advancedOpen); }}
                className={cn("relative text-secondary-foreground [&_svg]:size-5", (advancedOpen || advancedCount > 0) && "border-primary")}
              >
                <FilterIcon />
                {advancedCount > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">{advancedCount}</span>}
              </Button>
            </>}
            {activeView === "dashboard" ? (
              <div className="ml-auto flex h-9 items-center rounded-lg bg-muted px-4 text-sm font-semibold text-primary">Khối Đơn vị</div>
            ) : (
              <div className="ml-auto flex rounded-lg bg-muted p-1 text-sm font-semibold">
                {(roleBlock ? [roleBlock] : ["all", "Khối Cơ quan", "Khối Đơn vị"] as const).map((b) => (
                  <button
                    key={b}
                    onClick={() => { if (!roleBlock) setBlock(b); }}
                    disabled={!!roleBlock}
                    className={cn(
                      // Theo nhóm nút Danh sách / Đơn vị thực hiện của VOffice: 160×36, chữ 600, không bóng.
                      "h-9 min-w-40 rounded-md px-3.5",
                      effectiveBlock === b ? "bg-card text-primary" : "text-body hover:text-foreground",
                    )}
                  >
                    {b === "all" ? "Tất cả" : b}
                  </button>
                ))}
              </div>
            )}
          </div>
          {advancedOpen && (
            <section aria-label="Tìm kiếm nâng cao" className="mb-4 border-b pb-5">
              <div aria-hidden="true" className="mb-2 h-3 w-full bg-gradient-to-b from-slate-400/25 via-slate-300/15 to-transparent" />
              <div className="flex items-center justify-between py-3">
                <h2 className="text-xl font-semibold text-foreground">Tìm kiếm nâng cao</h2>
                <Button variant="ghost" size="icon" aria-label="Thu gọn tìm kiếm nâng cao" onClick={() => setAdvancedOpen(false)}><ChevronUp className="!size-6" /></Button>
              </div>
              <div className="grid gap-x-4 gap-y-4 md:grid-cols-3">
                {([["employeeId", "Mã nhân viên"], ["owner", "Họ và tên"], ["id", "Mã phiếu"]] as const).map(([key, label]) => <label key={key} className="space-y-2 text-sm font-medium text-secondary-foreground">{label}<input aria-label={`Lọc theo ${label.toLowerCase()}`} placeholder={`Nhập ${label.toLowerCase()}`} className="block h-[42px] w-full rounded-md border border-input bg-card px-3 text-sm font-normal text-foreground shadow-xs" value={draftExtra[key]} onChange={event => setDraftExtra(current => ({ ...current, [key]: event.target.value }))} /></label>)}
                <label className="space-y-2 text-sm font-medium text-secondary-foreground">Khối<select aria-label="Lọc theo khối" disabled={!!roleBlock} className="block h-[42px] w-full rounded-md border border-input bg-card px-3 text-sm font-normal text-foreground shadow-xs" value={roleBlock ?? draftExtra.block} onChange={event => setDraftExtra(current => ({ ...current, block: event.target.value }))}><option value="">-- Tất cả --</option>{(roleBlock ? [roleBlock] : ["Khối Cơ quan", "Khối Đơn vị"]).map(value => <option key={value}>{value}</option>)}</select></label>
                <label className="space-y-2 text-sm font-medium text-secondary-foreground">Trạng thái<select aria-label="Lọc theo trạng thái" className="block h-[42px] w-full rounded-md border border-input bg-card px-3 py-2 text-sm font-normal text-foreground shadow-xs" value={draftExtra.status} onChange={event => setDraftExtra(current => ({ ...current, status: event.target.value }))}><option value="">-- Tất cả --</option>{visibleFilterSteps.map(item => <option key={item.key} value={item.key}>{item.key === "office" && previewRole === "cqdv" ? "BCL đang thẩm định" : item.key === "office" && previewRole === "strategy" ? "BCL thẩm định" : item.label}</option>)}{previewRole === "cqdv" && <><option value={CQDV_BCL_REVIEWED_FILTER}>BCL đã thẩm định</option><option value={CQDV_RESPONSE_FILTER}>Chờ CQĐV phản hồi</option></>}{previewRole === "strategy" && <option value={STRATEGY_REVIEWED_FILTER}>BCL đã thẩm định</option>}</select></label>
                <label className="space-y-2 text-sm font-medium text-secondary-foreground">Đơn vị/Cơ quan
                  <select aria-label="Lọc theo đơn vị/cơ quan" className="block h-[42px] w-full rounded-md border border-input bg-card px-3 text-sm font-normal text-foreground shadow-xs" value={draftUnit} onChange={(e) => setDraftUnit(e.target.value)}><option value="">-- Tất cả --</option>{[...new Set(evaluations.filter((e) => e.period === period && (effectiveBlock === "all" || e.block === effectiveBlock)).map((e) => e.unit))].sort((a, b) => a.localeCompare(b, "vi")).map((unit) => <option key={unit} value={unit}>{unit}</option>)}</select>
                </label>
                <label className="space-y-2 text-sm font-medium text-secondary-foreground">Xếp hạng Ki
                  <select aria-label="Lọc theo Ki" className="block h-[42px] w-full rounded-md border border-input bg-card px-3 text-sm font-normal text-foreground shadow-xs" value={draftKi} onChange={(e) => setDraftKi(e.target.value)}><option value="">-- Tất cả --</option>{["A+", "A", "B", "C", "D", "K"].map((ki) => <option key={ki} value={ki}>{ki}</option>)}<option value="unrated">Chưa xếp Ki</option></select>
                </label>
              </div>
              <div className="mt-5 flex justify-end gap-3">
                <Button variant="outline" className="h-[46px] px-7 text-base" onClick={() => { setDraftUnit(""); setDraftKi(""); setUnitFilter(""); setKiFilter(""); setDraftExtra(emptyAdvanced); setExtraFilter(emptyAdvanced); }}>Đặt lại</Button>
                <Button className="h-[46px] px-7 text-base" onClick={() => { setUnitFilter(draftUnit); setKiFilter(draftKi); setExtraFilter(draftExtra); }}>Tìm kiếm</Button>
              </div>
            </section>
          )}

          {previewRole === "office" && !(activeView === "ki" && (effectiveBlock === "Khối Đơn vị" || !rows.some(hasKiData))) && (() => {
            const { unassessed, total } = officeSummary;
            const assessed = total - unassessed;
            const percent = total ? Math.round((assessed / total) * 100) : 0;
            return (
              <section aria-label="Tiến độ đánh giá" className="mb-4 rounded-lg border bg-card p-4">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-sm font-semibold">Tiến độ đánh giá {period}</h2>
                  <span className="text-sm text-muted-foreground">Đã hoàn thành <span className="font-semibold text-foreground tabular-nums">{percent}%</span></span>
                </div>
                <div className="mb-4 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Tỷ lệ đã đánh giá" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
                  <div className="h-full rounded-full bg-success" style={{ width: `${percent}%` }} />
                </div>
                <dl className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-md bg-muted/50 px-4 py-3">
                    <dt className="text-xs text-muted-foreground">Cần đánh giá</dt>
                    <dd className="text-2xl font-semibold tabular-nums">{total}</dd>
                  </div>
                  <div className="rounded-md bg-muted/50 px-4 py-3">
                    <dt className="text-xs text-muted-foreground">Đã đánh giá</dt>
                    <dd className="text-2xl font-semibold tabular-nums text-success">{assessed}</dd>
                  </div>
                  <div className="rounded-md border border-primary/30 bg-primary/5 px-4 py-3">
                    <dt className="text-xs text-muted-foreground">Chưa đánh giá</dt>
                    <dd className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-2xl font-semibold tabular-nums text-primary">{unassessed}</span>
                      {unassessed > 0 && (
                        <Link to="/nhan-vien-chua-danh-gia" search={{ period, block, unit: unitFilter }} aria-label={`Xem ${unassessed} nhân viên chưa đánh giá`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                          Xem danh sách →
                        </Link>
                      )}
                    </dd>
                  </div>
                </dl>
              </section>
            );
          })()}

          {previewRole === "cqtt" && activeView === "kpi" && cqttNotice && <p role="status" className="mb-3 rounded-md border border-success/40 bg-success-soft px-3 py-2 text-sm text-success">{cqttNotice}</p>}
          {confirmer && activeView === "ki" ? (() => {
            // Lô Tổng hợp KI ở bước CQTT chờ bộ phận xác nhận (đã tổng hợp KI, chưa trình ký).
            const batch = evaluations.filter((e) => e.period === period && (effectiveBlock === "all" || e.block === effectiveBlock) && ["council", "council_adjust"].includes(e.step) && e.councilSummaryCreated && councilConfirmers(e.block).includes(previewRole));
            return batch.length ? <AggregateForm evaluations={batch} mode="ki" /> : <div className="rounded-lg border bg-card px-6 py-12 text-center"><h2 className="text-sm font-semibold">Chưa có Tổng hợp KI chờ xác nhận</h2><p className="mt-2 text-sm text-muted-foreground">Dữ liệu có sau khi Văn phòng (CQTT) chấm điểm và bấm Tổng hợp KI.</p></div>;
          })() : previewRole === "office" && activeView === "kpi" && !rows.some(officeInSummary) ? <div className="rounded-lg border bg-card px-6 py-12 text-center"><h2 className="text-sm font-semibold">Chưa có dữ liệu Tổng hợp đánh giá</h2><p className="mt-2 text-sm text-muted-foreground">Dữ liệu có sau khi Văn phòng thẩm định bấm Tổng hợp đánh giá ở tab Danh sách.</p><Button variant="outline" className="mt-4" onClick={() => setView("list")}>Mở danh sách Chờ thẩm định</Button></div> : previewRole === "cqtt" && activeView === "kpi" && !rows.some(cqttInSummary) ? <div className="rounded-lg border bg-card px-6 py-12 text-center"><h2 className="text-sm font-semibold">Chưa có dữ liệu Tổng hợp đánh giá</h2><p className="mt-2 text-sm text-muted-foreground">Dữ liệu Thường trực đánh giá có sau khi CQTT bấm Tổng hợp đánh giá ở tab Danh sách.</p><Button variant="outline" className="mt-4" onClick={() => { setCqttFilter("report"); setView("list"); }}>Mở danh sách đã hoàn tất đánh giá</Button></div> : (activeView === "ki" || activeView === "appendix") && !rows.some(hasKiData) && !(previewRole === "council" && activeView === "ki") ? <div className="rounded-lg border bg-card px-6 py-12 text-center"><h2 className="text-sm font-semibold">{activeView === "ki" ? "Chưa có dữ liệu Tổng hợp KPI" : "Chưa có dữ liệu Phụ lục Kết quả"}</h2><p className="mt-2 text-sm text-muted-foreground">Dữ liệu có sau khi CQTT hoàn tất rà soát, chấm điểm và gửi CQTT.</p></div> : previewRole === "council" && activeView === "ki" && !rows.some((e) => e.councilSummaryCreated || !["council", "council_adjust"].includes(e.step)) ? <div className="rounded-lg border bg-card px-6 py-12 text-center"><h2 className="text-sm font-semibold">Chưa có dữ liệu tổng hợp KI</h2><p className="mt-2 text-sm text-muted-foreground">Bấm Tổng hợp KI tại danh sách CQTT đã đánh giá để tạo dữ liệu.</p><Button variant="outline" className="mt-4" onClick={() => { setCouncilFilter("completed"); setView("list"); }}>Mở danh sách CQTT đã đánh giá</Button></div> : activeView !== "list" ? (
            <AggregateForm
              evaluations={(previewRole === "cqtt" && selectedBatch ? rows.filter((e) => (e.officeBatchId ?? e.period + "|" + e.block) === selectedBatch) : previewRole === "council" && activeView === "ki" ? rows.filter((e) => e.councilSummaryCreated || !["council", "council_adjust"].includes(e.step)) : aggregateRows).filter((e) => (activeView === "kpi" || hasKiData(e)) && (previewRole !== "cqtt" || activeView !== "kpi" || cqttInSummary(e)) && (previewRole !== "office" || activeView !== "kpi" || officeInSummary(e)))}
              mode={activeView}
              period={period}
              onOfficeSent={(count) => { setOfficeStatus("completed"); setView("kpi"); setOfficeNotice(`Đã gửi ${count} phiếu đến CQTT đánh giá.`); }}
              onStrategyFinished={previewRole === "strategy" ? () => {
                const ids = rows.filter((e) => e.step === "office" && e.officeSummarized && unitReviewScored(e)).map((e) => e.id);
                let issue: string | null = null;
                for (const id of ids) issue = issue ?? updateEvaluation(id, {}, "send");
                if (issue) { setOfficeNotice(issue); return; }
                setView("list");
                setOfficeNotice(`Đã hoàn tất đánh giá ${ids.length} phiếu.`);
              } : undefined}
              onCqttReturned={(count) => { setCqttFilter("waiting"); setCqttNotice(`Đã gửi điều chỉnh ${count} hồ sơ cho CQĐV/CQ. Hồ sơ chuyển sang trạng thái Chờ CQ/CQĐV phản hồi.`); }}
              batchCandidates={evaluations.filter(
                (e) => e.period === period && (previewRole !== "support_office" || (e.block === "Khối Cơ quan" && e.step === "support" && e.supportReviewed && e.supportSummarized)),
              )}
            />
          ) : (
            <div>
            {previewRole === "council" && activeView === "list" && (() => {
              // Giống màn Tổng hợp của CQTT: chip lọc, đếm đã tổng hợp, Tổng hợp KI cho các phiếu CQTT đã đánh giá.
              const scope = evaluations.filter((e) => e.period === period && (effectiveBlock === "all" || e.block === effectiveBlock));
              const pendingCouncil = scope.filter((e) => councilStatus(e.step, !!e.councilReviewed) === "pending");
              const reviewed = scope.filter((e) => councilStatus(e.step, !!e.councilReviewed) === "completed");
              const summarizedKi = reviewed.filter((e) => e.councilSummaryCreated);
              const toSummarize = reviewed.filter((e) => !e.councilSummaryCreated);
              const chip = "rounded-md border bg-card px-2.5 py-1 text-xs text-muted-foreground";
              return (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold">Danh sách đánh giá</h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className={chip + " font-medium text-foreground"}>{period}</span>
                      <button type="button" onClick={() => setCouncilFilter("pending")} aria-pressed={councilFilter === "pending"} className={cn(chip, "hover:border-primary/40", councilFilter === "pending" && "border-primary/40 bg-accent text-primary")}>Chờ CQTT đánh giá <b className="font-semibold tabular-nums">{pendingCouncil.length}</b></button>
                      <button type="button" onClick={() => setCouncilFilter("completed")} aria-pressed={councilFilter === "completed"} className={cn(chip, "hover:border-primary/40", councilFilter === "completed" && "border-primary/40 bg-accent text-primary")}>CQTT đã đánh giá <b className="font-semibold tabular-nums">{reviewed.length}</b></button>
                      <span className={chip}>Đã tổng hợp KI <b className="font-semibold text-foreground tabular-nums">{summarizedKi.length}</b></span>
                    </div>
                  </div>
                  {councilFilter === "completed" && <Button
                    disabled={!toSummarize.length}
                    title={toSummarize.length ? `Tổng hợp KI ${toSummarize.length} cá nhân CQTT đã đánh giá` : "Không còn cá nhân nào chờ tổng hợp KI"}
                    onClick={() => { createCouncilSummary(toSummarize.map((e) => e.id)); setView("ki"); }}
                  >
                    <KanbanSquare />Tổng hợp KI
                  </Button>}
                </div>
              );
            })()}
            {previewRole === "office" && activeView === "list" && (() => {
              const inScope = evaluations.filter((e) => e.period === period && (effectiveBlock === "all" || e.block === effectiveBlock));
              const waiting = inScope.filter((e) => e.step === "office");
              const chip = "rounded-md border bg-card px-2.5 py-1 text-xs text-muted-foreground";
              return (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold">Danh sách đánh giá</h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className={chip + " font-medium text-foreground"}>{period}</span>
                      <span className={chip}>Cơ quan <b className="font-semibold text-foreground tabular-nums">{rows.filter((e) => e.block === "Khối Cơ quan").length}</b> phiếu</span>
                      <span className={chip}>Đơn vị <b className="font-semibold text-foreground tabular-nums">{rows.filter((e) => e.block === "Khối Đơn vị").length}</b> phiếu</span>
                      <span className={chip}>Chờ thẩm định <b className="font-semibold text-foreground tabular-nums">{waiting.length}</b></span>
                    </div>
                  </div>
                  {/* Chờ thẩm định: gửi các phiếu đang hiển thị sang Tổ giúp việc; Tổ giúp việc: Văn phòng tổng hợp gửi CQTT. */}
                  {officeStatus === "pending" && <div className="flex flex-wrap items-center gap-2">
                  <Button onClick={() => {
                    // Tổng hợp các phiếu Chờ thẩm định đang hiển thị → có dữ liệu ở tab Tổng hợp đánh giá.
                    const ids = rows.filter((e) => e.step === "office").map((e) => e.id);
                    const issue = summarizeOffice(ids);
                    if (issue) { setOfficeNotice(issue); return; }
                    setOfficeNotice("");
                    setView("kpi");
                  }} disabled={!rows.some((e) => e.step === "office")} title="Tổng hợp các phiếu Chờ thẩm định đang hiển thị"><KanbanSquare />Tổng hợp đánh giá</Button>
                  <Button onClick={() => {
                    const ids = rows.filter((e) => e.step === "office").map((e) => e.id);
                    const issue = sendToSupport(ids);
                    if (issue) { setOfficeNotice(issue); return; }
                    toast.success("Gửi tổ giúp việc thành công");
                    // Người gửi thuộc Tổ giúp việc: chuyển sang bộ lọc Tổ giúp việc; không thuộc: chỉ báo gửi thành công.
                    if (isSupportRole(previewRole)) { setOfficeStatus("pending"); setOfficeNotice(`Gửi thành công ${ids.length} phiếu sang Tổ giúp việc.`); }
                    else { setSentToSupport(true); setOfficeNotice(`Gửi thành công ${ids.length} phiếu sang Tổ giúp việc.`); }
                  }} disabled={sentToSupport || !rows.some((e) => e.step === "office")} title="Gửi các phiếu Chờ thẩm định đang hiển thị sang Tổ giúp việc"><Send />Gửi tổ giúp việc</Button>
                  </div>}
                  {officeNotice && <p role="status" className="w-full text-sm text-success">{officeNotice}</p>}
                </div>
              );
            })()}
            {previewRole === "strategy" && activeView === "list" && (() => {
              const waiting = rows.filter((e) => e.step === "office");
              const scored = waiting.filter(unitReviewScored);
              const progress = recipientSubmissionSummary(evaluations, period, "strategy");
              const chip = "rounded-md border bg-card px-2.5 py-1 text-xs text-muted-foreground";
              return (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold">Danh sách đánh giá</h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className={chip + " font-medium text-foreground"}>{period}</span>
                      <span className={chip}>Tổng phiếu <b className="font-semibold text-foreground tabular-nums">{progress.total}</b></span>
                      <span className={chip}>Đã gửi BCL <b className="font-semibold text-foreground tabular-nums">{progress.sent}</b></span>
                      <button type="button" className={cn(chip, "hover:border-primary/40", showRecipientUnsentOnly && "border-primary/40 bg-accent text-primary")} onClick={() => setShowRecipientUnsentOnly((value) => !value)} aria-pressed={showRecipientUnsentOnly}>{showRecipientUnsentOnly ? "Hiện tất cả" : "Xem chưa gửi"} <b className="font-semibold tabular-nums">{progress.remaining}</b></button>
                      <span className={chip}>Đã chấm điểm <b className="font-semibold text-foreground tabular-nums">{scored.length}</b></span>
                    </div>
                  </div>
                  {officeNotice && <p role="status" className="w-full text-sm text-success">{officeNotice}</p>}
                </div>
              );
            })()}
            {previewRole === "support_office" && activeView === "list" && (() => {
              // Văn phòng (đại diện Tổ giúp việc): tổng hợp các phiếu ở bước Tổ giúp việc và gửi CQTT.
              const inScope = evaluations.filter((e) => e.period === period && (effectiveBlock === "all" || e.block === effectiveBlock));
              const atSupport = inScope.filter((e) => e.step === "support");
              const waitingForReview = atSupport.filter((e) => !e.supportReviewed);
              const reviewedSupport = atSupport.filter((e) => e.supportReviewed);
              const progress = recipientSubmissionSummary(evaluations, period, "support_office");
              const chip = "rounded-md border bg-card px-2.5 py-1 text-xs text-muted-foreground";
              return (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold">Danh sách đánh giá</h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className={chip + " font-medium text-foreground"}>{period}</span>
                      <span className={chip}>Tổng phiếu <b className="font-semibold text-foreground tabular-nums">{progress.total}</b></span>
                      <span className={chip}>Đã gửi Tổ giúp việc <b className="font-semibold text-foreground tabular-nums">{progress.sent}</b></span>
                      <button type="button" className={cn(chip, "hover:border-primary/40", showRecipientUnsentOnly && "border-primary/40 bg-accent text-primary")} onClick={() => setShowRecipientUnsentOnly((value) => !value)} aria-pressed={showRecipientUnsentOnly}>{showRecipientUnsentOnly ? "Hiện tất cả" : "Xem chưa gửi"} <b className="font-semibold tabular-nums">{progress.remaining}</b></button>
                      <span className={chip}>Chờ thẩm định <b className="font-semibold text-foreground tabular-nums">{waitingForReview.length}</b></span>
                      <span className={chip}>Chờ Tổng hợp <b className="font-semibold text-foreground tabular-nums">{reviewedSupport.length}</b></span>
                    </div>
                  </div>
                  {officeNotice && <p role="status" className="w-full text-sm text-success">{officeNotice}</p>}
                </div>
              );
            })()}
            {previewRole === "cqtt" && activeView === "list" && (() => {
              // CQTT đánh giá chi tiết từng cá nhân xong thì Tổng hợp sang form Thường trực đánh giá.
              const scope = evaluations.filter((e) => e.period === period && (effectiveBlock === "all" || e.block === effectiveBlock));
              const reviewing = scope.filter((e) => e.step === "cqtt");
              // CQTT bấm Hoàn tất đánh giá → phiếu sang chờ báo cáo CQTT, tính vào "Đã hoàn tất đánh giá".
              const finished = scope.filter((e) => e.step === "cqtt_report");
              const toSummarize = finished.filter((e) => !e.cqttSummarized && cqttSummarizable(e));
              const summarized = scope.filter((e) => ["cqtt", "cqtt_report"].includes(e.step) && e.cqttSummarized);
              const chip = "rounded-md border bg-card px-2.5 py-1 text-xs text-muted-foreground";
              return (
                <div className="mb-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold">Danh sách đánh giá</h2>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className={chip + " font-medium text-foreground"}>{period}</span>
                        <button type="button" onClick={() => setCqttFilter("pending")} aria-pressed={cqttFilter === "pending"} className={cn(chip, "hover:border-primary/40", cqttFilter === "pending" && "border-primary/40 bg-accent text-primary")}>Chờ CQTT đánh giá <b className="font-semibold tabular-nums">{reviewing.length}</b></button>
                        <button type="button" onClick={() => setCqttFilter("report")} aria-pressed={cqttFilter === "report"} className={cn(chip, "hover:border-primary/40", cqttFilter === "report" && "border-primary/40 bg-accent text-primary")}>Đã hoàn tất đánh giá <b className="font-semibold tabular-nums">{finished.length}</b></button>
                        <span className={chip}>Đã tổng hợp <b className="font-semibold text-foreground tabular-nums">{summarized.length}</b></span>
                      </div>
                    </div>
                    {cqttFilter === "report" && <Button
                      disabled={!finished.length}
                      title={finished.length ? `Tổng hợp ${finished.length} cá nhân đã hoàn tất đánh giá` : "Chưa có cá nhân nào hoàn tất đánh giá"}
                      onClick={() => {
                        const issue = summarizeCqtt(toSummarize.map((e) => e.id));
                        setCqttError(issue ?? "");
                    if (!issue) setView("kpi");
                      }}
                    >
                      <KanbanSquare />Tổng hợp đánh giá
                    </Button>}
                  </div>
                  {cqttError && <p role="alert" className="mt-2 text-sm text-primary">{cqttError}</p>}
                </div>
              );
            })()}
            {["council", "office", "support_office"].includes(previewRole) && (
              <div className="mb-3 flex items-center gap-3">
                <div className="flex rounded-lg bg-muted p-1 text-sm" role="tablist" aria-label="Kiểu xem danh sách">
                  {([["form", "Theo phiếu"], ["task", "Theo nhiệm vụ"]] as const).map(([k, l]) => (
                    <button key={k} type="button" role="tab" aria-selected={listMode === k} onClick={() => setListMode(k)}
                      className={cn("rounded-md px-3 py-1.5", listMode === k ? "bg-card font-medium text-primary shadow-sm" : "text-muted-foreground")}>{l}</button>
                  ))}
                </div>
              </div>
            )}
            {listMode === "task" && ["council", "office", "support_office"].includes(previewRole) ? <TaskScoringView evaluations={rows} showActions={!(previewRole === "council" && councilFilter === "completed")} /> : <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1200px] text-sm">
                <thead className="bg-muted text-left text-xs font-medium text-foreground">
                  <tr>
                    {[
                      "Mã phiếu",
                      "Mã nhân viên",
                      "Họ và tên",
                      "Đơn vị giao",
                      "Đơn vị thực hiện",
                      "Khối",
                      "Ngày đánh giá",
                      "CBNV đánh giá",
                      "QLTT đánh giá",
                      "Xếp loại",
                      "Trạng thái",
                      ...(previewRole === "cqtt" || previewRole === "council" ? ["Tổng hợp"] : []),
                      "Thao tác",
                    ].map((h) => (
                      <th key={h} className="whitespace-nowrap px-3 py-3 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={previewRole === "cqtt" || previewRole === "council" ? 13 : 12} className="py-10 text-center text-muted-foreground">
                        Không có phiếu đánh giá phù hợp
                      </td>
                    </tr>
                  )}
                  {pageRows.map((e) => {
                    const bclScore = e.block === "Khối Đơn vị" && e.officeSummarized ? unitScoreTotal(e.criteria, "cqtt") : null;
                    const result = bclScore !== null ? { ...templateResult(e), score: bclScore, ki: rating(bclScore).ki, rating: rating(bclScore).label } : templateResult(e);
                    return (
                      <tr key={e.id} className="border-b hover:bg-muted/40">
                        <td className="whitespace-nowrap px-3 py-4 text-muted-foreground">{e.id}</td>
                        <td className="px-3 py-4">{e.employeeId ?? "—"}</td>
                        <td className="px-3 py-4">
                          <Link
                            to="/danh-gia/$id"
                            params={{ id: e.id }}
                            className="font-medium hover:text-primary"
                          >
                            {e.owner}
                          </Link>
                        </td>
                        <td className="px-3 py-4" title={ASSIGNING_UNIT.name}>
                          {ASSIGNING_UNIT.label}
                        </td>
                        <td className="max-w-64 px-3 py-4">
                          <Link
                            to="/danh-gia/$id"
                            params={{ id: e.id }}
                            className="hover:text-primary"
                          >
                            {e.unit}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-3 py-4">{e.block}</td>
                        <td className="whitespace-nowrap px-3 py-4">{e.deadline}</td>
                        <td className="px-3 py-4 font-medium">
                          {totalScore(e.criteria).toFixed(2)}
                        </td>
                        <td className="px-3 py-4 font-medium">{(e.block === "Khối Đơn vị" && e.criteria.some(c => c.cqtt !== undefined)
                            ? unitScoreTotal(e.criteria, "cqtt")
                            : ["council", "council_adjust", "ceo", "approved", "dispatch", "sign", "done"].includes(e.step)
                              ? allocatedTotal(e.criteria)
                              : e.criteria.some(c => c.cqtt !== undefined) ? cqttTaskTotal(e.criteria) : cqttTotal(e))?.toFixed(2) ?? "—"}</td>
                        <td className="px-3 py-4">{result.ki}</td>
                        <td className="px-3 py-4">
                          <StatusPill tone={statusToneOf(e)}>
                            {previewRole === "council" && ["council", "council_adjust"].includes(e.step) && e.councilReviewed ? "CQTT đã đánh giá" : statusLabelOf(e)}
                          </StatusPill>
                          {previewRole === "cqtt" && e.step === "cqtt" && cqttScoredCount(e.criteria) > 0 && (
                            <div className="mt-1 text-xs text-muted-foreground">Đã chấm {cqttScoredCount(e.criteria)}/{e.criteria.length} công việc</div>
                          )}
                          {(() => {
                            const sla = slaFor(e);
                            const n = { ...DEFAULT_NOTIFICATIONS, ...(workflows[e.block].notifications ?? {}) };
                            return sla && ((sla.overdue && n.overdueAlert) || (!sla.overdue && n.remindBeforeDays > 0 && sla.daysLeft <= n.remindBeforeDays)) ? (
                              <div className={"mt-1 text-xs " + (sla.overdue ? "font-medium text-primary" : "text-amber-700")} title={`Hạn xử lý ${sla.due.toLocaleDateString("vi-VN")} (${sla.slaDays} ngày)`}>
                                {slaLabel(sla)}
                              </div>
                            ) : null;
                          })()}
                        </td>
                        {previewRole === "cqtt" && <td className="whitespace-nowrap px-3 py-4">{e.step === "cqtt_report" ? <span className={cn("inline-flex rounded-md border px-2 py-1 text-xs font-medium", e.cqttSummarized ? "border-green-200 bg-green-50 text-green-700" : "border-amber-200 bg-amber-50 text-amber-700")}>{e.cqttSummarized ? "Đã tổng hợp" : "Chưa tổng hợp"}</span> : cqttInSummary(e) ? <span className="inline-flex rounded-md border border-green-200 bg-green-50 px-2 py-1 text-xs font-medium text-green-700">Đã tổng hợp</span> : "—"}</td>}
                        {previewRole === "council" && <td className="whitespace-nowrap px-3 py-4">{councilStatus(e.step, !!e.councilReviewed) === "completed" ? <span className={cn("inline-flex rounded-md border px-2 py-1 text-xs font-medium", e.councilSummaryCreated ? "border-green-200 bg-green-50 text-green-700" : "border-amber-200 bg-amber-50 text-amber-700")}>{e.councilSummaryCreated ? "Đã tổng hợp" : "Chưa tổng hợp"}</span> : e.step === "ceo" || ["approved", "dispatch", "sign", "done"].includes(e.step) ? <span className="inline-flex rounded-md border border-green-200 bg-green-50 px-2 py-1 text-xs font-medium text-green-700">Đã tổng hợp</span> : "—"}</td>}
                        <td className="px-3 py-4">
                          <div className="flex items-center gap-2 text-body">
                            {selfEditable(e, previewRole) && (previewRole === "cqdv" || canActOnSelf(e, CURRENT_USER)) && (
                              <Button variant="ghost" size="action" title="Chỉnh sửa" aria-label={`Chỉnh sửa ${e.id}`} asChild><Link to="/danh-gia/$id" params={{ id: e.id }} search={{ mode: "edit" }}><EditIcon /></Link></Button>
                            )}
                            {previewRole === "cqtt" && e.step === "cqtt_report" && cqttSummarizable(e) && (
                              e.cqttSummarized
                                ? null
                                : <Button variant="outline" size="icon" className="h-8 w-8" aria-label={`Tổng hợp ${e.id}`} title="Tổng hợp" onClick={() => { const issue = summarizeCqtt([e.id]); setCqttError(issue ?? ""); if (!issue) setView("kpi"); }}><KanbanSquare className="h-4 w-4" /></Button>
                            )}
                            {previewRole === "council" && ["council", "council_adjust"].includes(e.step) && e.councilReviewed && (
                              e.councilSummaryCreated
                                ? null
                                : <Button variant="outline" size="icon" className="h-8 w-8" aria-label={`Tổng hợp KI ${e.id}`} title="Tổng hợp KI" onClick={() => { createCouncilSummary([e.id]); setView("ki"); }}><KanbanSquare className="h-4 w-4" /></Button>
                            )}
                            {previewRole === "support_office" && e.step === "support" && (
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-primary hover:text-primary" title="Thẩm định" aria-label={`Thẩm định phiếu ${e.id}`} asChild><Link to="/danh-gia/$id" params={{ id: e.id }} search={{ mode: "edit" }}><ClipboardCheck className="h-4 w-4" /></Link></Button>
                            )}
                            {commenter && e.step === "support" && (
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-primary hover:text-primary" title="Cho ý kiến" aria-label={`Cho ý kiến ${e.id}`} asChild><Link to="/danh-gia/$id" params={{ id: e.id }}><MessageSquarePlus className="h-4 w-4" /></Link></Button>
                            )}
                            {previewRole === "office" && e.step === "office" && (
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-primary hover:text-primary" title="Thẩm định" aria-label={`Thẩm định phiếu ${e.id}`} asChild><Link to="/danh-gia/$id" params={{ id: e.id }} search={{ mode: "edit" }}><ClipboardCheck className="h-4 w-4" /></Link></Button>
                            )}
                            {previewRole === "cqdv" && e.block === "Khối Đơn vị" && e.officeSummarized && (
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-primary hover:text-primary" asChild><Link to="/danh-gia/$id" params={{ id: e.id }} search={{ action: "unit-sign" }} title="Trình ký CQ" aria-label={`Trình ký CQ ${e.id}`}><ClipboardCheck className="h-4 w-4" /></Link></Button>
                            )}
                            {((previewRole === "cqtt" && ["cqtt", "cqtt_report"].includes(e.step)) || (previewRole === "council" && ["council", "council_adjust"].includes(e.step)) || (previewRole === "strategy" && e.block === "Khối Đơn vị" && e.step === "office")) && (
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-primary hover:text-primary" title={previewRole === "strategy" ? "Thẩm định" : "Đánh giá"} aria-label={`${previewRole === "strategy" ? "Thẩm định" : "Đánh giá"} ${e.id}`} asChild><Link to="/danh-gia/$id" params={{ id: e.id }} search={{ mode: "edit" }}><ClipboardCheck className="h-4 w-4" /></Link></Button>
                            )}
                            <Button variant="ghost" size="action" asChild>
                              <Link to="/danh-gia/$id" params={{ id: e.id }} title="Xem chi tiết" aria-label={`Xem chi tiết ${e.id}`}><Eye /></Link>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ListPagination total={rows.length} page={page} pageSize={pageSize} onPageChange={page => setPagination({ scope, page })} onPageSizeChange={setPageSize} />
            </>}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
