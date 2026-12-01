import { Copy, Eye, Plus, Undo2 } from "lucide-react";
import { TrashIcon } from "@/components/icons";
import { Fragment, useState } from "react";
import { TaskDetailDialog, type TaskContext } from "@/components/TaskDetailDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { assignedTargetPeriodLabel, cqttTaskScores, defaultUnitSubsection, totalScore, unitTotalScore, UNIT_SECTION_LABELS, UNIT_SUBSECTION_LABELS, type Criterion, type UnitSection, type UnitSubsection } from "@/lib/evaluation";
import type { SourceTask } from "@/lib/source-tasks";

export type FormCriterion = Criterion & { sourceTaskId?: string | undefined; manual?: boolean | undefined };
const MANUAL = "__manual__";
const groups = [["A", "A. Nhiệm vụ trọng tâm, trọng điểm"], ["B-I", "I. Mục tiêu theo chức năng"], ["B-II", "II. Chỉ số kiểm soát ngành dọc"]] as const;
const unitGroups = Object.entries(UNIT_SECTION_LABELS) as [UnitSection, string][];
const unitGroupColors: Record<UnitSection, string> = {
  A: "bg-rose-50 text-red-600",
  B: "bg-rose-50 text-red-600",
  C: "bg-rose-50 text-red-600",
  D: "bg-rose-50 text-red-600",
  E: "bg-rose-50 text-red-600",
  F: "bg-rose-50 text-red-600",
};
const field = "h-9 w-full rounded-md border bg-card px-2 text-sm";
export function CreateEvaluationTable({ items, tasksFor, onChange, onCopyQltt, cqttLimits, cqttScore = null, qlttReferenceScores = null, fillVerticalSpace = false, detailContext, period, showAssignedTarget = false, unitForm = false }: {
  items: FormCriterion[];
  /** Ngữ cảnh phiếu để mở chi tiết nhiệm vụ đã chọn; bỏ trống thì không hiện nút xem chi tiết. */
  detailContext?: TaskContext;
  /** Điểm CQTT (khi CQTT gửi điều chỉnh về) — phân bổ theo tỷ lệ tự đánh giá, chỉ để tham chiếu. */
  cqttScore?: number | null;
  /** Điểm QLTT đã chấm, chỉ hiển thị tham chiếu khi đơn vị phản hồi phiếu. */
  qlttReferenceScores?: (number | null)[] | null;
  fillVerticalSpace?: boolean;
  cqttLimits?: (number | null)[];
  onCopyQltt?: (() => void) | undefined;
  tasksFor: (group: Criterion["group"]) => SourceTask[];
  onChange: (items: FormCriterion[]) => void;
  period?: string;
  showAssignedTarget?: boolean;
  unitForm?: boolean;
}) {
  const assignedTargetLabel = assignedTargetPeriodLabel(period ?? "Quý III/2026");
  const [weightError, setWeightError] = useState("");
  // ponytail: chỉ lưu index chờ xác nhận; xóa thật nằm trong nút "Đồng ý".
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const [excludedTaskIds, setExcludedTaskIds] = useState<Set<string>>(new Set());
  const [detailIndex, setDetailIndex] = useState<number | null>(null);
  const displayGroups = unitForm ? unitGroups : groups;
  const itemsInGroup = (item: FormCriterion, key: string) => unitForm ? item.unitSection === key : item.group === key;
  const tasksForDisplay = (key: string) => unitForm
    ? (["A", "B-I", "B-II"] as const).flatMap((group) => tasksFor(group)).filter((task) => task.criterion.unitSection === key)
    : tasksFor(key as Criterion["group"]);
  const visibleTasksForDisplay = (key: string) => tasksForDisplay(key).filter((task) => !excludedTaskIds.has(task.id));
  const addToGroup = (key: string) => {
    const rank = displayGroups.findIndex(([groupKey]) => groupKey === key);
    const itemRank = (item: FormCriterion) => displayGroups.findIndex(([groupKey]) => itemsInGroup(item, groupKey));
    const after = items.findIndex(c => itemRank(c) > rank);
    const targetWeight = key === "A" ? 0.2 : 0.8;
    const currentGroupWeight = items.filter((item) => itemsInGroup(item, key)).reduce((sum, item) => sum + item.weight, 0);
    const defaultWeight = Math.max(0, Math.round((targetWeight - currentGroupWeight) * 10000) / 10000);
    const next = [...items];
    next.splice(after < 0 ? items.length : after, 0, { group: unitForm && key !== "A" ? "B-I" : key as Criterion["group"], unitSection: unitForm ? key as UnitSection : undefined, goal: unitForm && key === "F" ? "Điểm cộng" : "", kpi: "", unit: "", weight: defaultWeight, target: { t: "", b: "", s: "" }, result: "", self: 0, ...(unitForm && key === "F" ? { manual: true } : {}) });
    onChange(next);
  };
  const addToSubsection = (key: UnitSubsection) => {
    const section = key.slice(0, 1) as UnitSection;
    const group: Criterion["group"] = section === "D" ? "B-II" : "B-I";
    const last = items.reduce((lastIndex, item, index) => (item.unitSubsection === key ? index : lastIndex), -1);
    const next = [...items];
    next.splice(last < 0 ? next.length : last + 1, 0, {
      group,
      unitSection: section,
      unitSubsection: key,
      goal: "",
      kpi: "",
      unit: "",
      weight: 0,
      target: { t: "", b: "", s: "" },
      result: "",
      self: 0,
      manual: true,
    });
    onChange(next);
  };
  const update = (index: number, patch: Partial<FormCriterion>) => {
    const next = items.map((c, i) => i === index ? { ...c, ...patch } : c);
    if (unitForm && unitTotalScore(next) > 5) {
      setWeightError("Tổng điểm KPI cộng điểm cộng không được vượt quá 5.");
      return;
    }
    setWeightError("");
    onChange(next);
  };
  // Lấy trực tiếp điểm CQTT đã chấm từng công việc (hồ sơ cũ: phân bổ từ điểm nhóm).
  const cqttAllocated = cqttLimits ?? (cqttScore === null ? null : cqttTaskScores(items, cqttScore));
  const showCqtt = cqttScore !== null;
  const showQlttReference = qlttReferenceScores !== null && !showCqtt;
  const cqttSum = cqttAllocated ? Math.round(items.reduce((s, c, i) => s + c.weight * (cqttAllocated[i] ?? 0), 0) * 100) / 100 : null;
  const qlttReferenceSum = qlttReferenceScores ? Math.round(items.reduce((s, c, i) => s + c.weight * (qlttReferenceScores[i] ?? 0), 0) * 100) / 100 : null;
  const span = (showCqtt || showQlttReference ? 16 : 15) + Number(showAssignedTarget);
  // Nhiệm vụ bắt buộc = mọi nhiệm vụ nguồn của đơn vị; "Đã loại" = nhiệm vụ nguồn không còn trong phiếu.
  const requiredTasks = displayGroups.flatMap(([key]) => visibleTasksForDisplay(key));
  const usedTaskIds = new Set(items.map((c) => c.sourceTaskId).filter(Boolean));
  const removedTasks = requiredTasks.filter((task) => !usedTaskIds.has(task.id));
  // Thay thế = nhiệm vụ nhập tay thêm mới (không nằm trong danh sách hệ thống).
  const manualCount = items.filter((c) => c.manual).length;
  // Đã đánh giá = nhiệm vụ hệ thống còn trong phiếu và đã chọn điểm tự đánh giá.
  const evaluatedCount = items.filter((c) => c.sourceTaskId && !c.manual && c.self > 0).length;
  const restoreTask = (task: SourceTask) => {
    const rank = (taskItem: SourceTask) => displayGroups.findIndex(([key]) => unitForm ? key === taskItem.criterion.unitSection : key === taskItem.criterion.group);
    const after = items.findIndex((c) => {
      const currentRank = displayGroups.findIndex(([key]) => itemsInGroup(c, key));
      return currentRank > rank(task);
    });
    const next = [...items];
    next.splice(after < 0 ? items.length : after, 0, { ...task.criterion, self: 0, council: undefined, sourceTaskId: task.id });
    onChange(next);
  };
  return <div>
    {weightError && <p role="alert" className="mb-2 text-sm text-primary">{weightError}</p>}
    {(requiredTasks.length > 0 || manualCount > 0) && <div className="mb-2 flex flex-wrap items-center gap-4 text-sm">
      <span>Cần đánh giá: <b>{requiredTasks.length}</b></span>
      <span>Đã đánh giá: <b>{evaluatedCount}</b></span>
      <span>Đã loại: <b>{removedTasks.length}</b></span>
      <span>Thay thế: <b>{manualCount}</b></span>
    </div>}
    {removedTasks.length > 0 && <details className="mb-2 rounded-md border bg-card p-2 text-sm">
      <summary className="cursor-pointer font-medium">Đã loại ({removedTasks.length})</summary>
      <ul className="mt-2 space-y-1">{removedTasks.map((task) => <li key={task.id} className="flex items-center justify-between gap-2">
        <span>{task.criterion.goal} — {task.status}</span>
        <Button type="button" variant="outline" size="sm" onClick={() => restoreTask(task)}>Khôi phục</Button>
      </li>)}</ul>
    </details>}
    <div className={`relative isolate ${fillVerticalSpace ? "max-h-[68dvh]" : "max-h-[55dvh]"} overflow-auto rounded-lg border`}>
    <table className="w-full min-w-[1474px] text-left text-sm">
      <thead className="sticky top-0 z-30 bg-muted text-xs shadow-[0_1px_0_0_hsl(var(--border))]">
        <tr>{["STT", "TT", "Nhiệm vụ", "Chỉ số đo lường KPI", "Phương pháp đo", "Đơn vị đo", "Tỷ trọng (%)"].map((h) => <th key={h} rowSpan={2} className={"border-r px-3 py-3 font-medium " + (h === "Tỷ trọng (%)" ? "text-center " : "") +  (h === "STT" ? "sticky left-0 z-20 w-12 min-w-12 bg-muted" : h === "TT" ? "sticky left-12 z-20 w-12 min-w-12 bg-muted"  : h === "Nhiệm vụ" ? "sticky left-24 z-20 w-80 min-w-80 max-w-80 bg-muted shadow-[2px_0_0_0_hsl(var(--border))]" : "")}>{h === "Tỷ trọng (%)" ? <span className="inline-flex flex-col items-center justify-center whitespace-nowrap leading-snug"><span>Tỷ trọng</span><span>(%)</span></span> : h === "Nhiệm vụ" ? "Mục tiêu nhiệm vụ/công việc" : h}{h === "Nhiệm vụ" && <span className="block font-normal italic">(Kết quả mong đợi đối với nhiệm vụ/công việc)</span>}{h === "Phương pháp đo" && <span className="block font-normal italic">(công thức hoặc mô tả cách tính)</span>}{h === "Đơn vị đo" && <span className="block font-normal italic">(số, số lượng, %, điểm, ...)</span>}</th>)}
          {showAssignedTarget && <th rowSpan={2} className="min-w-36 border-r px-3 py-3 text-center font-medium">{assignedTargetLabel}</th>}
          <th colSpan={3} className="border-b border-r p-2 text-center font-medium">Các mức chỉ tiêu</th>
          <th rowSpan={2} className="whitespace-nowrap px-3 font-medium">Ngày bắt đầu</th><th rowSpan={2} className="whitespace-nowrap px-3 font-medium">Ngày hoàn thành</th>
          <th colSpan={2} className="border-b p-2 text-center font-medium">Đánh giá kết quả thực hiện mục tiêu nhiệm vụ/công việc</th>{(showCqtt || showQlttReference) && <th rowSpan={2} className="p-3 text-center font-medium">QLTT<br />đánh giá<br /><span className="whitespace-nowrap">(Điểm 1-5)</span></th>}<th rowSpan={2} className="p-3">Thao tác</th>
        </tr>
        <tr>{["Tối thiểu (T - Threshold)", "Mong đợi (B - Base)", "Thách thức (S - Stretch)", "Kết quả thực hiện", "CBNV tự đánh giá (1–5)"].map((h) => <th key={h} className={"p-2 text-center align-top font-medium" + (h.includes(" - ") ? " min-w-32" : "")}>{h === "CBNV tự đánh giá (1–5)" ? <>CBNV tự<br />đánh giá<br /><span className="whitespace-nowrap">(Điểm 1-5)</span>{onCopyQltt && <Button type="button" variant="outline" size="icon" className="mx-auto mt-1 h-7 w-7" title="Sao chép điểm QLTT vào CBNV tự đánh giá" aria-label="Sao chép điểm QLTT vào CBNV tự đánh giá" disabled={!cqttAllocated?.length || cqttAllocated.some(score => score == null)} onClick={onCopyQltt}><Copy className="h-3.5 w-3.5" /></Button>}</> : h.includes(" - ") ? <><span className="block whitespace-nowrap">{h.slice(0, h.indexOf(" ("))}</span><span className="mt-1 block whitespace-nowrap font-normal">{h.slice(h.indexOf(" (") + 1)}</span></> : h}</th>)}</tr>
      </thead>
      <tbody>{displayGroups.map(([group, label]) => <Fragment key={group}>
        {!unitForm && group === "B-I" && <tr className="bg-accent/50"><th colSpan={span} className="py-2 font-semibold text-primary"><div className="sticky left-0 w-fit max-w-[calc(100vw-6rem)] px-3">B. Nhóm mục tiêu theo chức năng <span className="ml-3 font-normal text-muted-foreground">{Math.round(items.filter((c) => c.group !== "A").reduce((sum, c) => sum + c.weight, 0) * 100)}% / 80%</span></div></th></tr>}
        <tr className={unitForm ? unitGroupColors[group as UnitSection] : "bg-accent/50"}><th colSpan={span} className="py-2"><div className={group === "A" ? "sticky left-0 w-fit px-3 font-semibold" : "sticky left-0 w-fit pl-6 pr-3 font-medium"}>{label}<span className="ml-3 font-normal opacity-75">{Math.round(items.filter((c) => itemsInGroup(c, group)).reduce((sum, c) => sum + c.weight, 0) * 100)}%</span></div></th></tr>
        {(() => {
          const entries = items.map((item, index) => ({ item, index })).filter(({ item }) => itemsInGroup(item, group));
          const subsections = UNIT_SUBSECTION_LABELS[group as UnitSection] ?? [];
          const subsectionOf = (item: FormCriterion) => item.unitSubsection ?? defaultUnitSubsection({ ...item, unitSection: item.unitSection });
          const ordered = unitForm && subsections.length
            ? subsections.flatMap((sub) => entries.filter(({ item }) => subsectionOf(item) === sub.key))
            : entries;
          return ordered.map(({ item, index }, rowIndex) => {
            const subsection = unitForm ? subsectionOf(item) : undefined;
            const firstSubsectionRow = subsection && ordered.findIndex((entry) => subsectionOf(entry.item) === subsection) === rowIndex;
            return <Fragment key={index}>
              {firstSubsectionRow && <tr className="bg-yellow-100 text-slate-900"><th colSpan={span} className="py-1.5 text-left"><div className="sticky left-0 w-fit px-6 font-semibold">{subsections.find((sub) => sub.key === subsection)?.label}</div></th></tr>}
              <tr className="border-t align-top">
          <td className="sticky left-0 z-10 min-w-12 bg-card p-3 text-center">{index + 1}</td><td className="sticky left-12 z-10 min-w-12 bg-card p-3 text-center">{items.slice(0, index + 1).filter(c => c.group === group).length}</td>
              <td className="sticky left-24 z-10 w-80 min-w-80 max-w-80 bg-card p-2 shadow-[2px_0_0_0_hsl(var(--border))]"><div className="flex items-center gap-1">
            {unitForm && item.unitSection === "F" ? <span className="px-2 font-medium">Điểm cộng</span> : <>
            {item.manual
              ? <Input aria-label={`Tên nhiệm vụ nhập tay ${index + 1}`} required className="h-9 min-w-0 flex-1" placeholder="Nhập tên nhiệm vụ *" value={item.goal} onChange={(e) => update(index, { goal: e.target.value })} />
              : <select required aria-label={index ? `Nhiệm vụ * ${index + 1}` : "Nhiệm vụ *"} className={field + " min-w-0 flex-1"} value={item.sourceTaskId ?? ""} onChange={(e) => {
                  if (e.target.value === MANUAL) { onChange(items.map((c, i) => i === index ? { group: c.group, unitSection: c.unitSection, unitSubsection: c.unitSubsection, goal: "", kpi: "", method: "", unit: "", weight: c.weight, target: { t: "", b: "", s: "" }, result: c.result, self: 0, manual: true } : c)); return; }
                  const task = tasksForDisplay(group).find((task) => task.id === e.target.value);
                  if (task) onChange(items.map((c, i) => i === index ? { ...task.criterion, self: 0, council: undefined, sourceTaskId: task.id } : c));
                }}><option value="" disabled>{tasksForDisplay(group).length ? "Chọn nhiệm vụ" : "Không có nhiệm vụ phù hợp"}</option>{tasksForDisplay(group).map((task) => <option key={task.id} value={task.id} disabled={items.some((c, i) => i !== index && c.sourceTaskId === task.id)}>{task.criterion.goal} — {task.status}</option>)}<option value={MANUAL}>＋ Nhập nhiệm vụ mới</option></select>}
            {detailContext && !item.manual && item.sourceTaskId && <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0" title="Xem chi tiết nhiệm vụ" aria-label={`Xem chi tiết nhiệm vụ ${index + 1}`} onClick={() => setDetailIndex(index)}><Eye className="h-4 w-4" /></Button>}
            {item.manual && <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0" title="Chọn lại từ hệ thống" aria-label={`Chọn lại nhiệm vụ ${index + 1}`} onClick={() => onChange(items.map((c, i) => i === index ? { group: c.group, unitSection: c.unitSection, unitSubsection: c.unitSubsection, goal: "", kpi: "", method: "", unit: "", weight: c.weight, target: { t: "", b: "", s: "" }, result: c.result, self: 0 } : c))}><Undo2 className="h-4 w-4" /></Button>}
            </>}
          </div></td>
          {unitForm && item.unitSection === "F" ? <td colSpan={4} className="p-3 text-center text-muted-foreground">—</td> : <>
          <td className="p-2"><Input aria-label={`Chỉ số đo lường KPI ${index + 1}`} readOnly={!item.manual} required={item.manual} className="min-w-44" value={item.kpi} onChange={(e) => update(index, { kpi: e.target.value })} /></td>
          <td className="p-2"><Input aria-label={`Phương pháp đo ${index + 1}`} readOnly={!item.manual} className="min-w-40" value={item.method ?? ""} onChange={(e) => update(index, { method: e.target.value })} /></td>
          <td className="p-2"><Input aria-label={`Đơn vị đo ${index + 1}`} readOnly={!item.manual} required={item.manual} className="w-24" value={item.unit} onChange={(e) => update(index, { unit: e.target.value })} /></td>
          <td className="p-2"><Input aria-label={`Tỷ trọng ${index + 1}`} required type="number" readOnly={!item.manual} className="w-24 text-center" min="0.01" max="100" step="0.01" value={item.weight === 0 ? "" : Math.round(item.weight * 10000) / 100} onChange={(e) => {
            const value = Number(e.target.value);
            const other = items.reduce((sum, c, i) => sum + (i !== index && c.group !== "A" ? c.weight : 0), 0);
            if (item.group !== "A" && value / 100 + other > 0.8 + 1e-8) {
              setWeightError("Tổng tỷ trọng nhóm B không được vượt 80%. Dòng này còn được nhập tối đa " + Math.max(0, Math.round((0.8 - other) * 10000) / 100) + "%.");
              return;
            }
            if (!Number.isFinite(value) || value < 0) return;
            e.currentTarget.value = e.target.value === "" ? "" : String(value);
            setWeightError("");
            update(index, { weight: value / 100 });
          }} /></td>
          </>}
          {showAssignedTarget && (unitForm && item.unitSection === "F" ? <td className="p-3 text-center text-muted-foreground">—</td> : <td className="p-2"><Input aria-label={`${assignedTargetLabel} ${index + 1}`} readOnly={!item.manual} className="min-w-28" value={item.assignedTarget ?? ""} onChange={(e) => update(index, { assignedTarget: e.target.value })} /></td>)}
          {unitForm && item.unitSection === "F" ? <><td colSpan={5} className="p-3 text-center text-muted-foreground">—</td><td className="p-2"><textarea aria-label={`Giải trình điểm cộng ${index + 1}`} readOnly className="min-h-16 w-52 rounded-md border bg-muted/30 p-2 text-sm" value={item.result} placeholder="BCL nhập giải trình" /></td></> : <>{(["t", "b", "s"] as const).map((key) => <td key={key} aria-label={`Chỉ tiêu ${key.toUpperCase()} ${index + 1}`} title={item.manual ? "Nhập tay" : "Lấy theo nhiệm vụ đã chọn"} className="min-w-20 whitespace-nowrap p-3 text-center tabular-nums">{item.manual ? <Input aria-label={`Chỉ tiêu ${key.toUpperCase()} nhập tay ${index + 1}`} className="w-24 text-center" value={item.target[key]} onChange={(e) => update(index, { target: { ...item.target, [key]: e.target.value } })} /> : (item.target[key] || "—")}</td>)}
          <td className="whitespace-nowrap p-3 text-center">{item.manual ? <Input type="date" aria-label={`Ngày bắt đầu ${index + 1}`} className="w-36" value={item.startDate ?? ""} onChange={(e) => update(index, { startDate: e.target.value })} /> : (item.startDate?.split("-").reverse().join("/") ?? "—")}</td><td className="whitespace-nowrap p-3 text-center">{item.manual ? <Input type="date" aria-label={`Ngày hoàn thành ${index + 1}`} className="w-36" value={item.endDate ?? ""} onChange={(e) => update(index, { endDate: e.target.value })} /> : (item.endDate?.split("-").reverse().join("/") ?? "—")}</td>
          <td className="p-2"><textarea aria-label={`Kết quả thực hiện ${index + 1}`} className="min-h-16 w-52 rounded-md border bg-card p-2 text-sm" value={item.result} onChange={(e) => update(index, { result: e.target.value })} /></td></>}
          <td className="p-2">{unitForm && item.unitSection === "F" ? <span className="block text-center text-muted-foreground">—</span> : showCqtt ? <Input aria-label={`Điểm tự đánh giá nhiệm vụ ${index + 1}`} className="w-24 text-center" type="number" min="1" max={cqttLimits?.[index] ?? (cqttLimits ? 0 : 5)} step="0.01" value={item.self || ""} onChange={(e) => update(index, { self: Number(e.target.value) })} /> : <select aria-label={`Điểm tự đánh giá nhiệm vụ ${index + 1}`} className="mx-auto h-9 w-28 min-w-28 rounded-md border bg-card px-2 text-center" value={item.self || ""} onChange={(e) => update(index, { self: Number(e.target.value) })}><option value="">Chọn điểm</option>{[1, 2, 3, 4, 5].map(score => <option key={score} value={score}>{score}</option>)}</select>}</td>
          {(showCqtt || showQlttReference) && <td className="p-3 text-center font-medium text-primary" aria-label={`QLTT đánh giá ${index + 1}`} title="Điểm QLTT đã đánh giá cho công việc — tham chiếu, không chỉnh sửa">{unitForm && item.unitSection === "F" ? <span className="block text-center">—</span> : (showCqtt ? cqttAllocated?.[index] : qlttReferenceScores?.[index]) == null ? "—" : String(Math.round((showCqtt ? cqttAllocated![index]! : qlttReferenceScores![index]!) * 100) / 100)}</td>}
          <td className="p-2"><Button type="button" variant="ghost" size="action" title="Xóa nhiệm vụ" aria-label={`Xóa nhiệm vụ ${index + 1}`} disabled={items.length === 1} onClick={() => setPendingDelete(index)}><TrashIcon /></Button></td>
              </tr>
              {subsection && ordered.findIndex((entry) => subsectionOf(entry.item) === subsection) + ordered.filter((entry) => subsectionOf(entry.item) === subsection).length - 1 === rowIndex && <tr><td colSpan={span} className="border-t bg-card py-2"><div className="sticky left-0 w-fit px-3"><Button type="button" variant="outline" size="sm" onClick={() => addToSubsection(subsection as UnitSubsection)}><Plus />Thêm nhiệm vụ</Button></div></td></tr>}
            </Fragment>;
          });
        })()}
      {(!unitForm || group === "A") && group !== "F" && <tr><td colSpan={span} className="border-t bg-card py-2"><div className="sticky left-0 w-fit px-3"><Button type="button" variant="outline" size="sm" aria-label={`Thêm nhiệm vụ nhóm ${group}`} onClick={() => addToGroup(group)}><Plus />Thêm nhiệm vụ</Button></div></td></tr>}
      </Fragment>)}
      </tbody>
      <tfoot className="border-t bg-muted font-semibold"><tr><td colSpan={6} className="p-3">Tổng tỷ trọng</td><td className="p-2 text-center">{Math.round(items.reduce((sum, c) => sum + c.weight, 0) * 100)}%</td>{showAssignedTarget && <td />}<td colSpan={5} /><td className="whitespace-nowrap p-3 text-right">Tổng điểm (Ʃ Tỷ trọng * Điểm)</td><td className="p-3 text-center">{items.some((c) => c.self) ? (unitForm ? unitTotalScore(items) : totalScore(items)).toFixed(2) : "—"}</td>{(showCqtt || showQlttReference) && <td className="p-3 text-center text-amber-700">{(showCqtt ? cqttSum : qlttReferenceSum)?.toFixed(2) ?? "—"}</td>}<td /></tr></tfoot>
    </table>
    </div>
    {detailContext && detailIndex !== null && items[detailIndex] && <TaskDetailDialog ev={detailContext} criterion={items[detailIndex]!} index={detailIndex} onClose={() => setDetailIndex(null)} />}
    <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => { if (!open) setPendingDelete(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader className="text-center sm:text-center">
          <AlertDialogTitle>Bạn có chắc chắn muốn xóa nhiệm vụ {pendingDelete === null ? "" : items[pendingDelete]?.goal || `${pendingDelete + 1}`}?</AlertDialogTitle>
          <AlertDialogDescription className="sr-only">Nhiệm vụ sẽ bị xóa khỏi phiếu đánh giá.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="sm:justify-center">
          <AlertDialogCancel>Hủy</AlertDialogCancel>
          <AlertDialogAction onClick={() => {
            if (pendingDelete !== null) {
              const deleteIndex = pendingDelete;
              const deletedTaskId = items[deleteIndex]?.sourceTaskId;
              if (deletedTaskId) setExcludedTaskIds((current) => new Set([...current, deletedTaskId]));
              setPendingDelete(null);
              onChange(items.filter((_, i) => i !== deleteIndex));
            }
          }}>Đồng ý</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}
