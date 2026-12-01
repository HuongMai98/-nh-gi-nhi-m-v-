import { ListPagination } from "@/components/ListPagination";
import { evaluationCsvRows } from "@/lib/evaluation-csv";
import { EvaluationExportMenu } from "@/components/EvaluationExportMenu";
import { DirectorSigningDialog } from "@/components/DirectorSigningDialog";
import { BclSigningDialog } from "@/components/BclSigningDialog";
import { Bell, Check, CheckCircle2, Clock, Copy, Download, Save, Send, Undo2 } from "lucide-react";
import { councilConfirmers } from "@/lib/workflow";
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { AssessmentSummary } from "@/components/AssessmentSummary";
import { Button } from "@/components/ui/button";
import { useEvaluations } from "@/components/evaluation-context";
import {
  cqttTotal,
  councilAutoKi,
  councilCopyFromCqtt,
  councilKiDraft,
  KI_SCORE_RANGES,
  groupScore,
  templateResult,
  rating,
  kiError,
  councilConfirmState,
  needsCouncilConfirm,
  ROLES,
  type Evaluation,
  type Draft,
  type Ki,
} from "@/lib/evaluation";

export const fieldClass =
  "h-9 rounded-md border border-input bg-card px-2 text-sm disabled:bg-muted disabled:text-muted-foreground";
const number = (v: number | undefined | null) => (v == null ? "—" : v.toFixed(2));
const KI: Ki[] = ["A+", "A", "B", "C", "D", "K"];
export const LABOR = [
  "Tuân thủ",
  "Vi phạm nhưng chưa đến mức bị xử lý kỷ luật",
  "Bị xử lý kỷ luật lao động",
];
export function exportCsv(name: string, rows: (string | number | null | undefined)[][]) {
  const csv =
    "\ufeff" +
    rows
      .map((row) =>
        row
          .map((value) => {
            let text = String(value ?? "");
            if (/^[=+@-]/.test(text)) text = "'" + text;
            return '"' + text.replaceAll('"', '""') + '"';
          })
          .join(","),
      )
      .join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name + ".csv";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** Màu nhận diện mức Ki (dùng chung cho thẻ, thanh phân bố, nhãn). */
const KI_TONES = [
  { ki: "A+", hex: "#10b981", label: "Vượt xa yêu cầu", badge: "bg-emerald-600 text-white", bar: "bg-emerald-500", text: "text-emerald-600", card: "border-emerald-200 bg-emerald-50/60" },
  { ki: "A", hex: "#3b82f6", label: "Vượt yêu cầu", badge: "bg-blue-600 text-white", bar: "bg-blue-500", text: "text-blue-600", card: "border-blue-200 bg-blue-50/60" },
  { ki: "B", hex: "#8b5cf6", label: "Đạt yêu cầu", badge: "bg-violet-600 text-white", bar: "bg-violet-500", text: "text-violet-600", card: "border-violet-200 bg-violet-50/60" },
  { ki: "C", hex: "#f59e0b", label: "Gần đạt yêu cầu", badge: "bg-amber-500 text-white", bar: "bg-amber-500", text: "text-amber-600", card: "border-amber-200 bg-amber-50/60" },
  { ki: "D", hex: "#f43f5e", label: "Không đạt yêu cầu", badge: "bg-rose-600 text-white", bar: "bg-rose-500", text: "text-rose-600", card: "border-rose-200 bg-rose-50/60" },
  { ki: "K", hex: "#94a3b8", label: "Không đánh giá", badge: "bg-slate-500 text-white", bar: "bg-slate-400", text: "text-slate-600", card: "border-slate-200 bg-slate-50" },
] as const;
export function AggregateForm({
  allowPdfExport = true,
  evaluations,
  mode,
  onDraftChange,
  batchCandidates,
  period,
  onCouncilSummary,
  onCqttReturned,
  onOfficeSent,
  onStrategyFinished,
}: {
  onOfficeSent?: ((count: number) => void) | undefined;
  onStrategyFinished?: (() => void) | undefined;
  allowPdfExport?: boolean;
  onCqttReturned?: ((count: number) => void) | undefined;
  onCouncilSummary?: (() => void) | undefined;
  batchCandidates?: Evaluation[] | undefined;
  period?: string;
  onDraftChange?: ((draft: Draft) => void) | undefined;
  evaluations: Evaluation[];
  mode: "kpi" | "ki" | "dashboard" | "appendix";
}) {
  const { previewRole, notifyUnitBatch, approveBclSigning } = useEvaluations();
  const navigate = useNavigate();
  const [signingOpen, setSigningOpen] = useState(false);
  const [bclSigningOpen, setBclSigningOpen] = useState(false);
  const [pageSize, setPageSize] = useState(10);
  const scope = JSON.stringify([previewRole, mode, pageSize, evaluations.map(e => e.id)]);
  const [pagination, setPagination] = useState({ scope, page: 1 });
  const page = pagination.scope === scope ? Math.min(pagination.page, Math.max(1, Math.ceil(evaluations.length / pageSize))) : 1;
  const pageRows = evaluations.slice((page - 1) * pageSize, page * pageSize);
  const [councilDrafts, setCouncilDrafts] = useState<Record<string, Draft>>({});
  const [batchMessage, setBatchMessage] = useState("");
  const title =
    mode === "kpi"
      ? "Tổng hợp đánh giá"
      : mode === "ki"
        ? "Tổng hợp kết quả đánh giá và xếp hạng KI"
        : "Phụ lục Kết quả";
  const isKpi = mode === "kpi";
  // Tổng hợp KI sử dụng điểm CQTT đã chấm ở chi tiết công việc.
  const hideCqtt = mode === "ki" || previewRole === "ceo";
  const summaryRecords = evaluations.map((e) => ({ ...e, ...councilDrafts[e.id], ...(mode === "ki" ? { councilReviewed: true } : {}) }));
  const counts = KI.map((ki) => ({
    ki,
    n: summaryRecords.filter((e) => templateResult(e).ki === ki).length,
  }));
  const classified = counts.reduce((sum, c) => sum + c.n, 0);
  const denominator = counts.filter((c) => c.ki !== "K").reduce((n, c) => n + c.n, 0);
  function exportData() {
    exportCsv(title, evaluationCsvRows(summaryRecords, isKpi ? "kpi" : "ki"));
  }
  if (mode === "dashboard") return <TaskDashboard evaluations={evaluations} period={period} />;
  if (isKpi)
    return (
      <AssessmentSummary
        key={previewRole}
        onCouncilSummary={onCouncilSummary}
        onCqttReturned={onCqttReturned}
        onOfficeSent={onOfficeSent}
        onStrategyFinished={onStrategyFinished}
        batchCandidates={batchCandidates}
        evaluations={evaluations}
        allowPdfExport={allowPdfExport}
        onExport={exportData}
        onDraftChange={onDraftChange}
      />
    );
  return (
    <section className="space-y-4" aria-label={title}>
      <div className="space-y-3">
      <div className={"flex flex-wrap items-center justify-between gap-3" + (mode === "ki" ? " sticky z-30 bg-card py-2 " + (previewRole === "council" ? "top-14" : "top-0") : "")}>
        <div className="min-w-0 flex-1 basis-40">
          <h2 className="font-semibold">{title}</h2>
          {isKpi && <p className="mt-1 truncate text-xs text-muted-foreground">{"Điểm nhóm là phần điểm đã nhân tỷ trọng theo phiếu giao nhiệm vụ. CQTT chấm trên bảng tổng hợp."}</p>}
        </div>
        <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">{mode === "ki" && previewRole === "council" && <Button disabled={!evaluations.length || evaluations.some(e => !["council", "council_adjust"].includes(e.step) || needsCouncilConfirm(e))} title={evaluations.some(needsCouncilConfirm) ? "Chờ bộ phận xác nhận Tổng hợp KI trước khi trình ký GĐ" : "Xem PDF phiếu đánh giá cá nhân, Tổng hợp KI và chọn phiếu GNV kỳ tới"} onClick={() => { setBatchMessage(""); setSigningOpen(true); }}><Send />Trình ký GĐ</Button>}{mode === "ki" && previewRole === "strategy" && <><Button variant="outline" disabled={!evaluations.some((e) => e.block === "Khối Đơn vị" && e.officeSummarized)} onClick={() => { const issue = notifyUnitBatch(evaluations.filter((e) => e.block === "Khối Đơn vị" && e.officeSummarized).map((e) => e.id)); setBatchMessage(issue ?? "Đã gửi thông báo đến các đơn vị."); }}><Bell />Thông báo đơn vị</Button><Button variant="outline" disabled={!evaluations.some((e) => e.bclSigningStatus === "pending")} onClick={() => { const issue = approveBclSigning(evaluations.filter((e) => e.bclSigningStatus === "pending").map((e) => e.id)); setBatchMessage(issue ?? "Tờ trình đã hoàn thành."); }}><Check />Phê duyệt tờ trình</Button><Button disabled={!evaluations.length} onClick={() => { setBatchMessage(""); setBclSigningOpen(true); }}><Send />Trình ký công văn</Button></>}{allowPdfExport && <EvaluationExportMenu evaluations={summaryRecords} mode="ki" onCsv={exportData} />}</div>
      </div>
      {mode === "ki" && ["office", "cqtt", "council", "politics", "hr", "support_strategy"].includes(previewRole) && <CouncilConfirmBar key={previewRole} evaluations={evaluations} />}
      {batchMessage && <p role="status" className="text-sm">{batchMessage}</p>}
      {signingOpen && mode === "ki" && previewRole === "council" && <DirectorSigningDialog evaluations={evaluations} open={signingOpen} onOpenChange={setSigningOpen} />}
      {bclSigningOpen && mode === "ki" && previewRole === "strategy" && <BclSigningDialog evaluations={evaluations} open={bclSigningOpen} onOpenChange={setBclSigningOpen} onSent={() => { setBclSigningOpen(false); void navigate({ to: "/soan-trinh-ky-bcl" }); }} />}
      {!isKpi && <KiDistribution counts={counts} denominator={denominator} total={evaluations.length} />}
      </div>
      {mode === "ki" && previewRole === "council" && (
        <div aria-label="Thống kê phiếu" className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {([["Cơ quan", evaluations.filter((e) => e.block === "Khối Cơ quan").length], ["Đơn vị", evaluations.filter((e) => e.block === "Khối Đơn vị").length], ["Tổng", evaluations.length]] as const).map(([label, count]) => <span key={label} className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-muted/40 px-2 py-1">{label}<b className="font-semibold tabular-nums text-foreground">{count}</b>phiếu</span>)}
          <span className="text-border">|</span>
          <span>CQTT đã chấm <b className="tabular-nums text-foreground">{evaluations.filter((e) => e.councilReviewed).length}/{evaluations.length}</b></span>
        </div>
      )}
      <div className={mode === "ki" ? "relative isolate max-h-[calc(100dvh-8rem)] overflow-auto rounded-lg border" : "overflow-x-auto rounded-lg border"}>
        <table className={"w-full text-left text-sm " + (mode === "ki" ? "min-w-[1100px]" : "min-w-[1320px]")}>
          <thead className={mode === "ki" ? "sticky top-0 z-20 bg-muted" : "bg-muted"}>
            <tr>
              {(isKpi
                ? [
                    "Mã nhân viên",
                    "Họ và tên",
                    "Đơn vị",
                    "Chức danh",
                    "Tự ĐG trọng tâm",
                    "Tự ĐG chức năng",
                    "Tổng tự ĐG",
                    "CQTT trọng tâm",
                    "CQTT chức năng",
                    "Tổng CQTT",
                    "Góp ý / Phản hồi",
                    "Thao tác",
                  ]
                : [
                    "Mã nhân viên",
                    "Họ và tên",
                    "Đơn vị",
                    "Chức danh",
                    ...(hideCqtt ? [] : ["Điểm CQTT"]),
                    "Điểm đánh giá",
                    "Xếp loại",
                    "Tuân thủ địa điểm",
                    "Tuân thủ nội quy",
                    "Xếp hạng Ki",
                    "Hoàn thành / Kiểm tra",
                    "Thao tác",
                  ]
              ).map((h) => (
                <th className={(mode === "ki" ? "px-2 py-2.5 leading-tight 2xl:py-3" : "px-3 py-3") + " whitespace-nowrap font-medium"} key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((e) => (
              <AggregateRow
                key={`${mode}-${e.id}-${e.updated}-${e.step}-${e.history?.length ?? 0}`}
                evaluation={e}
                initialDraft={councilDrafts[e.id]}
                mode={mode}
                onDraftChange={(draft) => { setCouncilDrafts((current) => ({ ...current, [e.id]: draft })); onDraftChange?.(draft); }}
              />
            ))}
            {!evaluations.length && (
              <tr>
                <td colSpan={12} className="p-8 text-center text-muted-foreground">
                  Không có hồ sơ phù hợp
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <ListPagination total={evaluations.length} page={page} pageSize={pageSize} onPageChange={page => setPagination({ scope, page })} onPageSizeChange={setPageSize} />
    </section>
  );
}
function AggregateRow({
  initialDraft,
  evaluation: e,
  mode,
  onDraftChange,
}: {
  initialDraft?: Draft | undefined;
  onDraftChange?: ((draft: Draft) => void) | undefined;
  evaluation: Evaluation;
  mode: "kpi" | "ki" | "appendix";
}) {
  const { previewRole, updateEvaluation, workflows } = useEvaluations();
  const isKpi = mode === "kpi";
  const editable = isKpi
    ? previewRole === "cqtt" && e.step === "cqtt"
    : false;
  const [draft, setDraft] = useState<Draft>(initialDraft ?? {});
  const [error, setError] = useState("");
  const [kiDriven, setKiDriven] = useState(false);
  const change = (patch: Draft) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    onDraftChange?.(next);
  };
  const current = { ...e, ...draft, ...(mode === "ki" ? { councilReviewed: true } : {}) };
  const councilTotalReadOnly = mode === "ki" && ["council", "politics", "hr", "strategy"].includes(previewRole);
  const result = templateResult(current);
  const numeric = (key: "cqttKey" | "cqttFunction" | "councilScore", label: string) => councilTotalReadOnly
    ? <span aria-label={`${label} ${e.id}`} className="font-medium tabular-nums">{number(current[key])}</span> : (
    <input
      aria-label={`${label} ${e.id}`}
      className={fieldClass + (mode === "ki" ? " w-20" : " w-24")}
      type="number"
      step="0.01"
      min={key === "councilScore" ? kiDriven && current.ki && current.ki !== "K" ? KI_SCORE_RANGES[current.ki].min : 1 : 0}
      max={key === "councilScore" && kiDriven && current.ki && current.ki !== "K" ? KI_SCORE_RANGES[current.ki].max : 5}
      disabled={!editable}
      readOnly={key === "councilScore" && councilTotalReadOnly}
      value={current[key] ?? ""}
      onChange={(event) => {
        if (key === "councilScore" && councilTotalReadOnly) return;
        const value = event.target.value === "" ? undefined : Number(event.target.value);
        if (key === "councilScore") setKiDriven(false);
        setError("");
        change(key === "councilScore" ? { councilScore: value, ki: councilAutoKi({ ...current, councilScore: value }) } : { [key]: value });
      }}
    />
  );
  const choose = (
    key: "ki" | "locationCompliance" | "laborCompliance",
    choices: string[],
    label: string,
  ) => councilTotalReadOnly ? <span aria-label={`${label} ${e.id}`}>{current[key] || "—"}</span> : (
    <select
      aria-label={`${label} ${e.id}`}
      disabled={!editable}
      className={fieldClass + (key === "laborCompliance" ? " w-36" : key === "ki" ? " w-20 2xl:w-24" : " w-28 2xl:w-32")}
      value={current[key] ?? ""}
      onChange={(event) => {
        const value = event.target.value;
        if (key === "ki") { setKiDriven(!councilTotalReadOnly && !!value); setError(""); change(councilTotalReadOnly ? { ki: value ? value as Ki : undefined } : value ? councilKiDraft(value as Ki) : { ki: undefined }); return; }
        setKiDriven(false);
        const patch = { [key]: value };
        change({ ...patch, ki: councilAutoKi({ ...current, ...patch }) });
      }}
    >
      <option value="">Chọn</option>
      {choices.map((choice) => (
        <option key={choice}>{choice}</option>
      ))}
    </select>
  );
  const cell = mode === "ki" ? "px-2 py-2.5 align-top 2xl:py-3" : "px-3 py-3 align-top";
  return (
    <tr className="border-t">
      <td className={cell + " tabular-nums"}>{e.employeeId ?? "—"}</td>
      <td className={cell + " min-w-36"}>
        <Link
          to="/danh-gia/$id"
          params={{ id: e.id }}
          className="font-medium text-primary hover:underline"
        >
          {e.owner}
        </Link>
      </td>
      <td className={cell + " min-w-40"}>{e.unit}</td>
      <td className={cell + " whitespace-nowrap"}>{e.jobTitle ?? "—"}</td>
      {isKpi ? (
        <>
          <td className={cell}>{number(groupScore(e, true))}</td>
          <td className={cell}>{number(groupScore(e, false))}</td>
          <td className={cell}>{number(groupScore(e, true) + groupScore(e, false))}</td>
          <td className={cell}>{numeric("cqttKey", "Điểm CQTT trọng tâm")}</td>
          <td className={cell}>{numeric("cqttFunction", "Điểm CQTT chức năng")}</td>
          <td className={cell}>{number(cqttTotal(current))}</td>
          <td className={cell}>
            <textarea
              aria-label={`Góp ý CQTT ${e.id}`}
              disabled={!editable}
              className={fieldClass + " h-20 w-60"}
              value={current.note ?? ""}
              onChange={(event) => change({ note: event.target.value })}
            />
            <div className="mt-2 text-xs">
              {e.response ? `${e.response}: ${e.responseNote}` : "Chưa có phản hồi"}
            </div>
          </td>
        </>
      ) : (
        <>
          {mode !== "ki" && previewRole !== "ceo" && <td className={cell}>{number(cqttTotal(e))}</td>}
          <td className={cell}>
            <div className="flex items-center gap-1">
              {numeric("councilScore", "Điểm đánh giá")}
              {editable && mode !== "ki" && previewRole !== "ceo" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  title="Sao chép Điểm CQTT"
                  aria-label={`Sao chép điểm CQTT ${e.id}`}
                  disabled={cqttTotal(e) === null}
                  onClick={() => {
                    setKiDriven(false);
                    setError("");
                    change(councilCopyFromCqtt(e));
                  }}
                >
                  <Copy />
                </Button>
              )}
            </div>
          </td>
          <td className={cell + " whitespace-nowrap"}>{result.rating}</td>
          <td className={cell}>
            {choose("locationCompliance", ["Tuân thủ", "Không tuân thủ"], "Tuân thủ địa điểm")}
          </td>
          <td className={cell}>{choose("laborCompliance", LABOR, "Tuân thủ nội quy")}</td>
          <td className={cell}>{choose("ki", KI, "Xếp Ki")}{current.ki && current.ki !== "K" && <p className="mt-1 text-xs text-muted-foreground">{KI_SCORE_RANGES[current.ki].min.toFixed(2)}–{KI_SCORE_RANGES[current.ki].max.toFixed(2)} điểm</p>}{current.ki === "K" && <p className="mt-1 text-xs text-muted-foreground">Không đánh giá</p>}</td>
          <td className={cell}>
            <div className="whitespace-nowrap">{result.completion}</div>
            {["council", "council_adjust", "ceo"].includes(e.step) && (
              <p className="mt-1 text-xs text-primary">{current.ki || Object.keys(draft).length ? kiError(current) : ""}</p>
            )}
          </td>
        </>
      )}
      <td className={cell}>
        {editable && (
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            title="Lưu"
            aria-label={`Lưu ${e.id}`}
            onClick={() => {
              if (kiDriven && current.ki && current.ki !== "K") {
                const range = KI_SCORE_RANGES[current.ki];
                if (current.councilScore === undefined || current.councilScore < range.min || current.councilScore > range.max) { setError(`Điểm Ki ${current.ki} phải trong khoảng ${range.min}–${range.max}.`); return; }
              }
              // Lưu cả khi giữ nguyên giá trị điền sẵn: CQTT bấm Lưu là đã chấm (giống Lưu tất cả).
              const issue = updateEvaluation(e.id, previewRole === "council" ? { ...draft, ki: current.ki } : draft);
              setError(issue ?? "Đã lưu");
            }}
          >
            <Save />
          </Button>
        )}
        <Link to="/danh-gia/$id" params={{ id: e.id }} className="mt-2 block whitespace-nowrap text-xs text-primary">
          Mở hồ sơ
        </Link>
        {error && (
          <p role="status" className="mt-2 text-xs">
            {error}
          </p>
        )}
      </td>
    </tr>
  );
}

/** Dashboard phân bổ xếp loại Ki theo mẫu tổng hợp: tỷ lệ và số người. */
function TaskDashboard({ evaluations: _evaluations, period = "Quý III/2026" }: { evaluations: Evaluation[]; period?: string }) {
  const q3Stats = [
    { ki: "A+", percent: 29, people: 8, color: "#10b981", label: "Vượt xa yêu cầu" },
    { ki: "A", percent: 50, people: 14, color: "#3b82f6", label: "Vượt yêu cầu" },
    { ki: "B", percent: 18, people: 5, color: "#8b5cf6", label: "Đạt yêu cầu" },
    { ki: "C", percent: 4, people: 1, color: "#f59e0b", label: "Gần đạt yêu cầu" },
    { ki: "D", percent: 0, people: 0, color: "#f43f5e", label: "Không đạt yêu cầu" },
  ];
  const q2Stats = [
    { ki: "A+", percent: 24, people: 7, color: "#10b981", label: "Vượt xa yêu cầu" },
    { ki: "A", percent: 50, people: 14, color: "#3b82f6", label: "Vượt yêu cầu" },
    { ki: "B", percent: 22, people: 6, color: "#8b5cf6", label: "Đạt yêu cầu" },
    { ki: "C", percent: 4, people: 1, color: "#f59e0b", label: "Gần đạt yêu cầu" },
    { ki: "D", percent: 0, people: 0, color: "#f43f5e", label: "Không đạt yêu cầu" },
  ];
  const emptyStats = q3Stats.map((item) => ({ ...item, percent: 0, people: 0 }));
  const stats = period === "Quý III/2026" ? q3Stats : period === "Quý II/2026" ? q2Stats : emptyStats;
  const totalPeople = stats.reduce((sum, item) => sum + item.people, 0);
  let offset = 0;
  const segments = totalPeople ? stats.map((item) => {
    const start = offset;
    offset += item.percent;
    return `${item.color} ${start}% ${offset}%`;
  }).join(", ") : "#e5e7eb 0 100%";
  return (
    <section aria-label="Dashboard tổng hợp xếp loại Ki" className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-sm font-semibold">Tổng hợp kết quả, xếp loại Ki</h3>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
          <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />{period}
        </span>
        <span className="ml-auto text-xs text-muted-foreground">Tổng số người: {totalPeople}</span>
      </div>
      <div className="mt-4 grid gap-5 lg:grid-cols-[280px_1fr]">
        <div className="rounded-lg border bg-card p-5">
          <div className="flex items-center justify-between"><div><p className="text-xs text-muted-foreground">Tổng số người</p><p className="mt-1 text-sm font-semibold">Phân bổ xếp loại Ki</p></div><span className="text-2xl font-bold tabular-nums text-primary">{totalPeople}</span></div>
          <div className="mt-6 flex justify-center"><div className="relative grid h-44 w-44 place-items-center rounded-full" style={{ background: `conic-gradient(${segments})` }} role="img" aria-label="Phân bổ xếp loại Ki: A+ 29%, A 50%, B 18%, C 4%, D 0%">
            <div className="grid h-32 w-32 place-items-center rounded-full bg-card text-center"><div><strong className="block text-3xl font-bold tabular-nums text-primary">{totalPeople ? "100%" : "—"}</strong><span className="text-xs text-muted-foreground">{totalPeople ? "Đã xếp loại Ki" : "Chưa có dữ liệu"}</span></div></div>
          </div></div>
          <p className="mt-5 border-t pt-3 text-center text-xs text-muted-foreground">{totalPeople ? "Kết quả tổng hợp theo kỳ đánh giá" : "Chưa có dữ liệu cho kỳ đánh giá này"}</p>
        </div>
        <div className="rounded-lg border bg-card p-5">
          <div className="border-b pb-3"><h4 className="text-sm font-semibold">Chi tiết xếp loại</h4><p className="mt-1 text-xs text-muted-foreground">Tỷ lệ và số người theo từng mức Ki</p></div>
          <div className="divide-y">
            {stats.map((item) => (
              <div key={item.ki} className="grid grid-cols-[42px_minmax(130px,1fr)_minmax(120px,2fr)_58px_70px] items-center gap-3 py-3" role="group" aria-label={`Xếp loại ${item.ki}: ${item.percent}% và ${item.people} người`}>
                <span className="grid h-8 w-8 place-items-center rounded-full text-sm font-bold text-white" style={{ backgroundColor: item.color }}>{item.ki}</span>
                <span className="text-sm"><strong>{item.label}</strong><span className="mt-0.5 block text-xs text-muted-foreground">Xếp loại {item.ki}</span></span>
                <span className="h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${item.percent}%`, backgroundColor: item.color }} /></span>
                <strong className="text-right text-sm tabular-nums" style={{ color: item.color }}>{item.percent}%</strong>
                <span className="text-right text-sm font-semibold tabular-nums">{item.people} người</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Phân bố xếp hạng Ki: vòng tròn tỷ lệ đạt yêu cầu, thẻ số lượng từng mức Ki và chỉ số tổng quan. */
function KiDistribution({ counts, denominator, total }: { counts: { ki: string; n: number }[]; denominator: number; total: number }) {
  const n = (ki: string) => counts.find((c) => c.ki === ki)?.n ?? 0;
  const pct = (v: number) => (denominator ? Math.round((v / denominator) * 1000) / 10 : 0);
  const passed = n("A+") + n("A") + n("B");
  const classified = counts.reduce((sum, c) => sum + c.n, 0);
  const missing = total - classified;
  const r = 54, circumference = 2 * Math.PI * r;
  let offset = 0;
  const arcs = KI_TONES.filter((t) => t.ki !== "K" && n(t.ki) > 0 && denominator).map((t) => {
    const length = (n(t.ki) / denominator) * circumference;
    const arc = { ki: t.ki, hex: t.hex, length, offset };
    offset += length;
    return arc;
  });
  return (
    <section aria-label="Phân bố xếp hạng Ki" className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="text-sm font-semibold">Phân bố xếp hạng Ki</h3>
        <span className={"inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium " + (missing ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700")}>
          <span className={"h-1.5 w-1.5 rounded-full " + (missing ? "bg-amber-500" : "bg-emerald-500")} />
          {missing ? `Còn ${missing}/${total} phiếu chưa xếp Ki` : `Đã xếp Ki đủ ${total} phiếu`}
        </span>
        <span className="ml-auto text-[11px] text-muted-foreground">Tỷ lệ tính trên số cá nhân có Ki (không gồm K)</span>
      </div>
      <div className="mt-4 grid items-stretch gap-4 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex items-center justify-center gap-5 rounded-xl border px-4 py-3">
          <div className="relative h-36 w-36" role="img" aria-label={"Tỷ lệ Ki: " + KI_TONES.filter((x) => x.ki !== "K").map((x) => `${x.ki} ${pct(n(x.ki))}%`).join(", ")}>
            <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
              <circle cx="64" cy="64" r={r} fill="none" stroke="currentColor" strokeWidth="12" className="text-muted" />
              {arcs.map((a) => <circle key={a.ki} cx="64" cy="64" r={r} fill="none" stroke={a.hex} strokeWidth="12" strokeDasharray={`${Math.max(a.length - (arcs.length > 1 ? 2 : 0), 0)} ${circumference}`} strokeDashoffset={-a.offset} className="transition-all duration-500"><title>{`${a.ki}: ${pct(n(a.ki))}%`}</title></circle>)}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-bold tabular-nums leading-none">{denominator ? `${pct(passed)}%` : "—"}</span>
              <span className="mt-1 max-w-24 text-[11px] leading-tight text-muted-foreground">Đạt yêu cầu trở lên</span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-y-2 rounded-xl bg-muted/50 p-3 sm:grid-cols-6 [&>*:nth-child(3n+1)]:border-l-0 sm:[&>*:nth-child(3n+1)]:border-l sm:[&>*:first-child]:border-l-0">
          {KI_TONES.map((t) => {
            const count = n(t.ki);
            return (
              <div key={t.ki} className={"flex flex-col justify-between gap-3 border-l px-3 py-2 " + (count ? "" : "opacity-60")}>
                <div className="flex items-start gap-2">
                  <span aria-hidden className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: t.hex }} />
                  <span className="min-w-0 leading-tight"><b className="block text-sm">{t.ki}</b><span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{t.label}</span></span>
                </div>
                <div className="flex flex-col gap-1">
                  <strong data-testid={`ki-count-${t.ki}`} className="text-3xl font-bold tabular-nums leading-none">{count}</strong>
                  <span className={"text-xs font-medium tabular-nums " + (count ? t.text : "text-muted-foreground")}>{t.ki === "K" ? "\u00a0" : `${pct(count)}%`}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** Xác nhận cả lô Tổng hợp KI ở bước CQTT: bộ phận xác nhận (mặc định Cơ quan Chính trị) Xác nhận;
* Văn phòng (CQTT) thấy trạng thái, chỉ trình ký GĐ khi đã được xác nhận. */
function CouncilConfirmBar({ evaluations }: { evaluations: Evaluation[] }) {
  const { previewRole, confirmCouncil } = useEvaluations();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const batch = evaluations.filter((e) => ["council", "council_adjust"].includes(e.step) && e.councilSummaryCreated && councilConfirmers(e.block).length && !(["office", "politics"].includes(previewRole) && e.block === "Khối Đơn vị"));
  if (!batch.length) return null;
  const confirmers = [...new Set(batch.flatMap((e) => councilConfirmers(e.block)))];
  const names = confirmers.map((r) => ROLES[r]).join(", ");
  const states = batch.map(councilConfirmState);
  const confirmed = batch.filter((e) => e.councilConfirmed);
  const adjust = batch.filter((e) => e.councilAdjustRequest);
  const isConfirmer = confirmers.includes(previewRole);
  const mineDone = isConfirmer && batch.every((e) => e.councilConfirmations?.some((c) => c.role === previewRole));
  const waitingFor = confirmers.filter((r) => batch.some((e) => councilConfirmers(e.block).includes(r) && !e.councilConfirmations?.some((c) => c.role === r)));
  const allConfirmed = states.every((s) => s === "confirmed");
  const last = confirmed.map((e) => e.councilConfirmed!).sort((a, b) => b.at.localeCompare(a.at))[0];
  const requests = [...new Map(adjust.map((e) => [e.councilAdjustRequest!.note + e.councilAdjustRequest!.at, e.councilAdjustRequest!])).values()];
  const tone = allConfirmed ? "border-green-200 bg-green-50 text-green-800" : adjust.length ? "border-amber-200 bg-amber-50 text-amber-900" : "border-blue-200 bg-blue-50 text-blue-900";
  return (
    <div role="region" aria-label="Xác nhận Tổng hợp KI" className={"flex flex-wrap items-start gap-3 rounded-lg border px-4 py-3 text-sm " + tone}>
      {allConfirmed ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <Clock className="mt-0.5 size-4 shrink-0" />}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-medium" data-testid="council-confirm-status">
          {allConfirmed
            ? `${ROLES[last?.role ?? confirmers[0]!]} đã xác nhận Tổng hợp KI (${batch.length} phiếu)${last ? ` · ${last.actorName ? last.actorName + " · " : ""}${last.at}` : ""}`
            : adjust.length
              ? `${names} yêu cầu Văn phòng (CQTT) điều chỉnh — ${adjust.length}/${batch.length} phiếu`
              : `Chờ ${(waitingFor.length ? waitingFor : confirmers).map((r) => ROLES[r]).join(", ")} xác nhận Tổng hợp KI — đã xác nhận ${confirmed.length}/${batch.length} phiếu`}
        </p>
        {!allConfirmed && requests.map((r, i) => <p key={i} className="whitespace-pre-wrap text-xs">“{r.note}” — {r.actorName ? r.actorName + " · " : ""}{ROLES[r.role]} · {r.at}</p>)}
        {!allConfirmed && previewRole === "council" && <p className="text-xs opacity-80">{adjust.length ? "Điều chỉnh theo yêu cầu (sửa điểm trên phiếu, tổng hợp lại nếu cần); bộ phận xác nhận sẽ xác nhận lại trước khi trình ký GĐ." : "Chỉ trình ký GĐ được sau khi lô Tổng hợp KI đã được xác nhận."}</p>}
        {message && <p role="status" className="text-xs">{message}</p>}
        {error && <p role="alert" className="text-xs text-primary">{error}</p>}
      </div>
      {isConfirmer && (
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button type="button" disabled={mineDone} onClick={() => {
            const issue = confirmCouncil(batch.filter((e) => !e.councilConfirmations?.some((c) => c.role === previewRole)).map((e) => e.id));
            setError(issue ?? ""); setMessage(issue ? "" : `${ROLES[previewRole]} đã xác nhận Tổng hợp KI ${batch.length} phiếu.`);
          }}><Check />{mineDone ? "Đã xác nhận" : "Xác nhận Tổng hợp KI"}</Button>
        </div>
      )}
    </div>
  );
}
