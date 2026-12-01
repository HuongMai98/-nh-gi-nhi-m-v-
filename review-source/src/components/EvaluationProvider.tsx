import { prepareSigningAttachments, type SigningAttachment } from "@/lib/director-signing";
import { CURRENT_USER, canActOnSelf, canSubmitEvaluation, validateSelfSubmission } from "@/lib/users";
import { useState, useRef, type ReactNode } from "react";
import {
  EVALUATIONS,
  allocatedTotal,
  councilAutoKi,
  kiError,
  processCqttBatch,
  forwardOfficeBatch,
  saveDraft,
  summarizeCqtt,
  summarizeOffice,
  supportComment,
  addComment,
  supportConfirm,
  confirmCouncilSummary,
  requestCouncilAdjust,
  transition,
  type PreviewRole,
  type Draft,
  type Action,
  type Evaluation,
  canonicalRole,
  isPerformerRole,
} from "@/lib/evaluation";
import { EvaluationContext } from "@/components/evaluation-context";
import {
  defaultVersions,
  effectiveVersion,
  normalizeBranches,
  setWorkflowVersions,
  todayIso,
  upgradeWorkflow,
  validateVersion,
  versionState,
  versionStatus,
  BLOCKS,
  type Block,
  type WorkflowConfig,
  type WorkflowVersion,
} from "@/lib/workflow";

const VERSIONS_KEY = "danh-gia.workflow-versions.v1";
const LEGACY_KEY = "danh-gia.workflow-config.v1";
const upgrade = (raw: unknown): WorkflowVersion => {
  const v = raw as WorkflowVersion;
  return { ...normalizeBranches(upgradeWorkflow(v as Parameters<typeof upgradeWorkflow>[0])), id: v.id, name: v.name, effectiveFrom: v.effectiveFrom, state: versionState(v) };
};
/** Đọc danh sách phiên bản đã lưu; chuyển cấu hình bản cũ (1 cấu hình/khối) thành phiên bản. */
function loadVersions(): WorkflowVersion[] {
  const defaults = defaultVersions();
  try {
    if (typeof localStorage === "undefined") return defaults;
    const raw = localStorage.getItem(VERSIONS_KEY);
    if (raw) {
      const list = (JSON.parse(raw) as unknown[]).map(upgrade).filter((v, _, all) => !validateVersion(v, all).length);
      if (BLOCKS.every((b) => effectiveVersion(list, b))) return list;
    }
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const saved = JSON.parse(legacy) as Partial<Record<Block, WorkflowConfig>>;
      return defaults.map((d) => (saved[d.block] ? upgrade({ ...saved[d.block], id: d.id, name: d.name, effectiveFrom: d.effectiveFrom }) : d));
    }
  } catch { /* dữ liệu lỗi: dùng mặc định */ }
  return defaults;
}
export function EvaluationProvider({ children }: { children: ReactNode }) {
  const [evaluations, setEvaluations] = useState(() => EVALUATIONS.map((e) =>
    e.block === "Khối Cơ quan" && e.step === "office"
      ? { ...e, step: "support" as const, supportOpinions: e.supportOpinions ?? [] }
      : e,
  ));
  const latestEvaluations = useRef(evaluations); latestEvaluations.current = evaluations;
  const signingInFlight = useRef(false);
  const [directorSigningDraft, setDirectorSigningDraft] = useState<import("./evaluation-context").DirectorSigningDraft | null>(null);
  const [signingFiles, setSigningFiles] = useState<Record<string, SigningAttachment[]>>({});
  const [workflowVersions, setVersionState] = useState(() => { const v = loadVersions(); setWorkflowVersions(v); return v; });
  const today = todayIso();
  // Phiên bản đang áp dụng hôm nay của từng khối — các màn xử lý hồ sơ dùng cấu hình này.
  const workflows = Object.fromEntries(BLOCKS.map((b) => [b, effectiveVersion(workflowVersions, b, today)!])) as Record<Block, WorkflowVersion>;
  function commitVersions(next: WorkflowVersion[]): string | null {
    const missing = BLOCKS.find((b) => !effectiveVersion(next, b, today));
    if (missing) return `${missing} phải luôn có một cấu hình đang áp dụng (ngày áp dụng không sau hôm nay).`;
    setWorkflowVersions(next);
    setVersionState(next);
    try { localStorage.setItem(VERSIONS_KEY, JSON.stringify(next)); } catch { /* chỉ lưu trong phiên */ }
    return null;
  }
  function saveWorkflowVersion(version: WorkflowVersion): string | null {
    const existing = workflowVersions.find((v) => v.id === version.id);
    const { published: _legacy, ...clean } = version;
    const normalized: WorkflowVersion = { ...clean, state: versionState(version), ...normalizeBranches(version), id: version.id, name: version.name.trim(), effectiveFrom: version.effectiveFrom, updatedAt: new Date().toLocaleString("vi-VN") };
    const errors = validateVersion(normalized, workflowVersions);
    if (errors.length) return errors[0]!;
    return commitVersions(existing ? workflowVersions.map((v) => (v.id === version.id ? normalized : v)) : [...workflowVersions, normalized]);
  }
  function deleteWorkflowVersion(id: string): string | null {
    const v = workflowVersions.find((x) => x.id === id);
    if (!v) return "Không tìm thấy cấu hình.";
    if (versionStatus(v, workflowVersions, today) === "active") return "Không xóa được cấu hình đang áp dụng.";
    return commitVersions(workflowVersions.filter((x) => x.id !== id));
  }
  /** Lưu nhanh cấu hình đang áp dụng của khối (giữ tương thích). */
  function saveWorkflow(config: WorkflowConfig): string | null {
    const current = workflows[config.block];
    return saveWorkflowVersion({ ...current, ...config, id: current.id, name: current.name, effectiveFrom: current.effectiveFrom });
  }
  const [previewRole, setPreviewRole] = useState<PreviewRole>("cqdv");
  const actorRole = canonicalRole(previewRole);
  function updateEvaluation(id: string, patch: Draft, action?: Action): string | null {
    const e = evaluations.find((item) => item.id === id);
    if (!e) return "Không tìm thấy hồ sơ.";
    const actingRole = previewRole === "strategy" && e.block === "Khối Đơn vị" && e.step === "office" ? "strategy" : actorRole;
    const canActAsAgency = previewRole === "cq" && e.block === "Khối Cơ quan";
    if (e.step === "self" && action === "submit" && !["cqdv"].includes(previewRole) && !canActAsAgency && !canSubmitEvaluation(e, CURRENT_USER))
      return "Chỉ người thực hiện hoặc người cùng đơn vị được gửi tổng hợp.";
    try {
      const now = new Date().toLocaleString("vi-VN");
      const returnAction = action === "return";
      const editable = Object.keys(patch).length > 0 && !returnAction;
      const saved = editable ? saveDraft(e, actingRole, patch, now) : e;
      if (e.step === "self" && action === "submit") {
        const issue = validateSelfSubmission(saved);
        if (issue) return issue;
      }
      const next = action
        ? transition(saved, actingRole, action, returnAction ? patch : patch.returnStage ? { returnStage: patch.returnStage } : {}, now)
        : saved;
      const attributed = { ...next, history: (next.history ?? []).map((entry, index) => e.step === "self" && index >= (e.history?.length ?? 0) ? { ...entry, actorName: CURRENT_USER.name, actorId: CURRENT_USER.employeeId } : entry) };
      setEvaluations((current) => current.map((item) => (item.id === id ? attributed : item)));
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Không thể cập nhật hồ sơ.";
    }
  }
  function sendOfficeBatch(ids: string[], drafts: Record<string, Draft> = {}): string | null {
    try {
      const next = forwardOfficeBatch(
        evaluations,
        previewRole,
        ids,
        drafts,
        new Date().toLocaleString("vi-VN"),
      );
      setEvaluations(next);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Không thể gửi tổng hợp.";
    }
  }
  function replaceSelfEvaluation(next: Evaluation): string | null {
    const existing = evaluations.find((e) => e.id === next.id);
    const canActAsAgency = previewRole === "cq" && existing?.block === "Khối Cơ quan";
    if (!existing || existing.step !== "self" || !isPerformerRole(previewRole) || (previewRole !== "cqdv" && !canActAsAgency && !canActOnSelf(existing, CURRENT_USER)))
      return "Chỉ người thực hiện hoặc người cùng đơn vị được cập nhật phiếu đang tự đánh giá.";
    if (next.employeeId !== existing.employeeId || next.unit !== existing.unit || next.block !== existing.block)
      return "Không được thay đổi người thực hiện và đơn vị của phiếu.";
    if (!["self", "office"].includes(next.step)) return "Trạng thái cập nhật không hợp lệ.";
    if (next.criteria.filter((c) => c.group !== "A").reduce((sum, c) => sum + c.weight, 0) > 0.8 + 1e-8)
      return "Tổng tỷ trọng nhóm B không được vượt 80%.";
    if (next.step === "office") { const issue = validateSelfSubmission(next); if (issue) return issue; }
    const history = [...(existing.history ?? []), { at: next.updated, role: actorRole, action: next.step === "office" ? "submit" : "Cập nhật phiếu", note: "", actorName: CURRENT_USER.name, actorId: CURRENT_USER.employeeId, before: JSON.stringify(existing.criteria), after: JSON.stringify(next.criteria) }];
    setEvaluations((current) => current.map((e) => e.id === existing.id ? { ...next, history } : e));
    return null;
  }
  return (
    <EvaluationContext.Provider
      value={{
        evaluations,
        signingFiles,
        directorSigningDraft,
        setDirectorSigningDraft,
        notifyUnitBatch: (ids) => {
          if (previewRole !== "strategy") return "Chỉ Ban Chiến lược được thông báo cho CQĐV.";
          if (!ids.length) return "Không có phiếu Khối Đơn vị đã thẩm định để thông báo.";
          const at = new Date().toLocaleString("vi-VN");
          setEvaluations((current) => current.map((e) => ids.includes(e.id) && e.block === "Khối Đơn vị" && e.officeSummarized ? { ...e, unitNotifiedAt: at } : e));
          return null;
        },
        completeBclSigning: (ids) => {
          if (previewRole !== "strategy") return "Chỉ Ban Chiến lược được hoàn tất trình ký công văn.";
          if (!ids.length) return "Không có kết quả Khối Đơn vị để chuyển cho CQTT.";
          const at = new Date().toLocaleString("vi-VN");
          setEvaluations((current) => current.map((e) => ids.includes(e.id) && e.block === "Khối Đơn vị" && e.officeSummarized
            ? { ...e, step: "council" as const, councilReviewed: true, councilSummaryCreated: true, councilConfirmed: { role: "council" as const, at }, unitResultSentAt: at, bclSigningStatus: "pending" as const }
            : e));
          return null;
        },
        approveBclSigning: (ids) => {
          if (previewRole !== "strategy") return "Chỉ Trưởng Ban Chiến lược được phê duyệt tờ trình.";
          if (!ids.length) return "Không có công văn đang trình ký.";
          setEvaluations((current) => current.map((e) => ids.includes(e.id) && e.block === "Khối Đơn vị" && e.bclSigningStatus === "pending" ? { ...e, bclSigningStatus: "approved" as const } : e));
          return null;
        },
        submitDirectorSigning: async (ids, options = {}) => {
          if (previewRole !== "council" && previewRole !== "cqdv") return "Chỉ CQTT hoặc CQĐV được trình ký.";
          if (signingInFlight.current) return "Đang tạo hồ sơ trình ký, vui lòng chờ.";
          signingInFlight.current = true;
          try {
            if (!ids.length) throw new Error("Không có hồ sơ để trình ký.");
            const source = ids.map(id => {
              const e = evaluations.find(e => e.id === id);
              if (!e) throw new Error("Không tìm thấy phiếu đánh giá để trình ký.");
              if (previewRole === "cqdv") {
                if (e.block !== "Khối Đơn vị" || !e.officeSummarized || !e.unitNotifiedAt) throw new Error("Phiếu chưa được Ban Chiến lược thẩm định và thông báo cho CQĐV.");
              } else if (!["council", "council_adjust"].includes(e.step) || !e.councilReviewed || !e.councilSummaryCreated) throw new Error("Hãy hoàn tất đánh giá và tổng hợp KI trước khi trình ký.");
              return e;
            });
            const at = new Date().toLocaleString("vi-VN");
            const requestId = crypto.randomUUID();
            const updates = new Map(source.map(e => [e.id, previewRole === "cqdv"
              ? { ...e, submittedForSignatureAt: at, directorSigningStatus: "pending" as const, directorSigningId: requestId }
              : e.block === "Khối Đơn vị" && e.unitResultSentAt
                ? { ...e, submittedForSignatureAt: at, directorSigningStatus: "pending" as const, directorSigningId: requestId }
                : { ...transition(e, "council", "submit", options.note ? { note: options.note } : {}, at), directorSigningId: requestId }] as const));
            const files = options.files?.length ? options.files : await prepareSigningAttachments(source);
            if (source.some(e => JSON.stringify(latestEvaluations.current.find(x => x.id === e.id)) !== JSON.stringify(e))) throw new Error("Dữ liệu phiếu đã thay đổi, vui lòng trình ký lại.");
            setSigningFiles(current => ({ ...current, [requestId]: files }));
            setEvaluations(current => current.map(e => updates.get(e.id) ?? e));
            return null;
          } catch (error) { return error instanceof Error ? error.message : "Không tạo được hồ sơ trình ký."; } finally { signingInFlight.current = false; }
        },
        processCeoBatch: (ids, action, note, drafts = {}, returnStage) => {
          if (previewRole !== "ceo") return "Chỉ GĐ được phê duyệt hoặc yêu cầu CQTT điều chỉnh.";
          try {
            if (action === "save" || Object.values(drafts).some(d => Object.keys(d).length)) throw new Error("Chỉ nhận kết quả trình ký, không sửa điểm tại bước này.");
            if (!ids.length) throw new Error("Không có hồ sơ chờ phê duyệt.");
            const updates = new Map(ids.map((id) => {
              const e = evaluations.find((e) => e.id === id);
              if (!e || e.step !== "ceo") throw new Error("Hồ sơ không còn chờ GĐ phê duyệt.");
              const now = new Date().toLocaleString("vi-VN");
              return [id, transition(e, "ceo", action, { note, ...(returnStage ? { returnStage } : {}) }, now)] as const;
            }));
            setEvaluations((current) => current.map((e) => updates.get(e.id) ?? e));
            return null;
          } catch (error) { return error instanceof Error ? error.message : "Không thể xử lý hồ sơ."; }
        },
        saveCouncilBatch: (ids, drafts, submit = false) => {
          if (submit) return "Vui lòng dùng Trình ký GĐ để lập đủ tài liệu đính kèm.";
          if (previewRole !== "council") return "Chỉ CQTT được lưu đánh giá.";
          try {
            if (!ids.length) throw new Error("Không có hồ sơ để lưu.");
            const updates = new Map(ids.map((id) => {
              const e = evaluations.find((e) => e.id === id);
              if (!e || !["council", "council_adjust"].includes(e.step)) throw new Error("Hồ sơ không còn ở bước CQTT đánh giá.");
              const at = new Date().toLocaleString("vi-VN");
              const next = saveDraft(e, "council", drafts[id] ?? {}, at);
              const issue = kiError(next);
              if (issue) throw new Error(e.owner + ": " + issue);
              return [id, next] as const;
            }));
            setEvaluations((current) => current.map((e) => updates.get(e.id) ?? e));
            return null;
          } catch (error) { return error instanceof Error ? error.message : "Không thể lưu tất cả."; }
        },
        createCouncilSummary: (ids) => {
          if (previewRole !== "council") return;
          // Chỉ tổng hợp các phiếu CQTT đã chấm xong; giữ nguyên điểm chi tiết.
          setEvaluations((current) => current.map((e) => {
            if (!ids.includes(e.id) || !["council", "council_adjust"].includes(e.step) || !e.councilReviewed) return e;
            const score = allocatedTotal(e.criteria);
            if (score === null) return e;
            const { councilConfirmed: _confirmed, councilConfirmations: _confirmations, ...rest } = e;
            const summary = { ...rest, councilScore: score, councilSummaryCreated: true };
            return { ...summary, ki: councilAutoKi(summary) };
          }));
        },
        replaceSelfEvaluation,
        previewRole,
        setPreviewRole,
        updateEvaluation,
        sendOfficeBatch,
        processCqttBatch: (ids, drafts, request) => {
          try { setEvaluations(processCqttBatch(evaluations, actorRole, ids, drafts, request, new Date().toLocaleString("vi-VN"))); return null; }
          catch (error) { return error instanceof Error ? error.message : "Không thể xử lý danh sách."; }
        },
        commentSupport: (id, note) => {
          try {
            const at = new Date().toLocaleString("vi-VN");
            setEvaluations(evaluations.map((e) => (e.id === id ? addComment(e, actorRole, note, at, CURRENT_USER.name) : e)));
            return null;
          } catch (error) { return error instanceof Error ? error.message : "Không thể gửi ý kiến."; }
        },
        confirmSupport: (id, note) => {
          try {
            const at = new Date().toLocaleString("vi-VN");
            setEvaluations((current) => current.map((e) => (e.id === id ? supportConfirm(e, actorRole, note, at, CURRENT_USER.name) : e)));
            return null;
          } catch (error) { return error instanceof Error ? error.message : "Không thể xác nhận."; }
        },
        confirmCouncil: (ids) => {
          try {
            if (!ids.length) throw new Error("Không có phiếu nào để xác nhận.");
            const at = new Date().toLocaleString("vi-VN");
            setEvaluations(evaluations.map((e) => (ids.includes(e.id) ? confirmCouncilSummary(e, actorRole, at, CURRENT_USER.name) : e)));
            return null;
          } catch (error) { return error instanceof Error ? error.message : "Không thể xác nhận."; }
        },
        requestCouncilAdjust: (ids, note) => {
          try {
            if (!ids.length) throw new Error("Không có phiếu nào để gửi điều chỉnh.");
            const at = new Date().toLocaleString("vi-VN");
            setEvaluations(evaluations.map((e) => (ids.includes(e.id) ? requestCouncilAdjust(e, actorRole, note, at, CURRENT_USER.name) : e)));
            return null;
          } catch (error) { return error instanceof Error ? error.message : "Không thể gửi điều chỉnh."; }
        },
        sendToSupport: (ids) => {
          try {
            const at = new Date().toLocaleString("vi-VN");
            setEvaluations(evaluations.map((e) => (ids.includes(e.id) ? transition(e, actorRole, "send", {}, at) : e)));
            return null;
          } catch (error) { return error instanceof Error ? error.message : "Không thể gửi tổ giúp việc."; }
        },
        summarizeCqtt: (ids) => {
          try {
            const at = new Date().toLocaleString("vi-VN");
            const next = evaluations.map((e) => (ids.includes(e.id) ? summarizeCqtt(e, actorRole, at) : e));
            setEvaluations(next);
            return null;
          } catch (error) { return error instanceof Error ? error.message : "Không thể tổng hợp."; }
        },
        summarizeOffice: (ids) => {
          try {
            const at = new Date().toLocaleString("vi-VN");
            setEvaluations(evaluations.map((e) => (ids.includes(e.id) ? summarizeOffice(e, actorRole, at) : e)));
            return null;
          } catch (error) { return error instanceof Error ? error.message : "Không thể tổng hợp."; }
        },
        addEvaluation: (e) => setEvaluations((current) => [e, ...current]),
        workflows,
        saveWorkflow,
        workflowVersions,
        saveWorkflowVersion,
        deleteWorkflowVersion,
      }}
    >
      {children}
    </EvaluationContext.Provider>
  );
}
