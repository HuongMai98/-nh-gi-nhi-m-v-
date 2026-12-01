import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  Bell,
  Calendar,
  CalendarCheck,
  ClipboardList,
  FileText,
  LayoutGrid,
  MoreVertical,
  PenLine,
  Settings,
  UserSquare,
} from "lucide-react";
import { councilConfirmers, stageOf, stageRoles } from "@/lib/workflow";
import { ROLES, canConfigureWorkflow, canonicalRole, isSupportCommenter, roleOf, stageRole, statusLabelOf, STATUS, visibleBlockForRole, type PreviewRole } from "@/lib/evaluation";
import { DEFAULT_NOTIFICATIONS, slaFor, slaLabel } from "@/lib/workflow";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useEvaluations } from "@/components/evaluation-context";

function notificationTime(value?: string) {
  const match = value?.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (match) {
    return new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]), Number(match[4] ?? 0), Number(match[5] ?? 0), Number(match[6] ?? 0)).getTime();
  }
  const parsed = value ? Date.parse(value) : NaN;
  return Number.isNaN(parsed) ? 0 : parsed;
}

const side = [
  Settings,
  CalendarCheck,
  PenLine,
  FileText,
  Calendar,
  ClipboardList,
  UserSquare,
  LayoutGrid,
];
const tabs = [
  "Điều hành",
  "Thực hiện",
  "Đánh giá",
  "KPI HIỆU SUẤT CÔNG VIỆC",
  "Quản lý nhóm nhiệm vụ",
];
type RoleGroup = "cqdv" | "support" | "council" | "strategy" | "other";
const roleGroupOf = (role: PreviewRole): RoleGroup =>
  ["cq", "cqdv"].includes(role) ? "cqdv" : ["council", "cqtt", "office"].includes(role) ? "council" : role === "strategy" ? "strategy" : ["support_office", "politics", "hr", "support_strategy"].includes(role) ? "support" : "other";
const roleOptionsOf = (group: RoleGroup): { role: PreviewRole; label: string }[] => {
  if (group === "support") return [{ role: "support_office", label: "Văn phòng" }, { role: "politics", label: "Cơ quan Chính trị" }, { role: "hr", label: "Tổ chức Nhân lực" }, { role: "support_strategy", label: "Ban Chiến lược (Tổ giúp việc)" }];
  // CQTT trên giao diện dùng luồng mới `council` (chấm điểm/tính Ki);
  // `cqtt` chỉ giữ tương thích dữ liệu cũ.
  if (group === "council") return [{ role: "council", label: "Văn phòng" }, { role: "politics", label: "Cơ quan Chính trị (CQCT)" }];
  if (group === "strategy") return [{ role: "strategy", label: "Khối Đơn vị (được cấu hình)" }];
  if (group === "cqdv") return [{ role: "cq", label: "Cơ quan" }, { role: "cqdv", label: "Đơn vị" }];
  return (Object.entries(ROLES) as [PreviewRole, string][]).filter(([role]) => !["performer", "ceo", "cqtt", "council", "cqdv"].includes(role)).map(([role, label]) => ({ role, label }));
};

export function AppShell({
  children,
  crumbs,
  title,
  actions,
  activeNav = "evaluation",
}: {
  children: ReactNode;
  crumbs: ReactNode;
  title: string;
  actions?: ReactNode;
  activeNav?: "evaluation" | "config";
}) {
  const { evaluations, previewRole, setPreviewRole, workflows } = useEvaluations();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [roleGroup, setRoleGroup] = useState<RoleGroup>(() => roleGroupOf(previewRole));
  const roleOptions = roleOptionsOf(roleGroup);
  const selectedRoleOption = roleOptions.some((option) => option.role === previewRole) ? previewRole : roleOptions[0]?.role;
  const isCqttViewer = ["cqtt", "council", "office", "politics"].includes(previewRole);
  // Thông báo theo cấu hình luồng duyệt của khối: đến bước / nhắc trước hạn / cảnh báo quá hạn, kênh hệ thống.
  const notifications = evaluations
    .filter((item) => {
      const unitResultForCouncil = isCqttViewer && item.block === "Khối Đơn vị" && !!item.unitResultSentAt;
      const bclUnitNotice = previewRole === "cqdv" && item.block === "Khối Đơn vị" && !!item.officeSummarized && !!item.unitNotifiedAt;
      const assignedToRole = roleOf(item) === canonicalRole(previewRole)
        || (item.step === "support" && isSupportCommenter(previewRole) && !item.supportOpinions?.some((o) => o.role === previewRole))
        || (item.step !== "custom" && !["support", "council"].includes(stageOf(item.step)) && stageRoles(item.block, stageOf(item.step)).includes(canonicalRole(previewRole)))
        || (item.step === "council" && !!item.councilSummaryCreated && !item.councilConfirmations?.some((c) => c.role === previewRole) && councilConfirmers(item.block).includes(canonicalRole(previewRole)));
      return item.step !== "done" && (!visibleBlockForRole(previewRole) || item.block === visibleBlockForRole(previewRole)) && (unitResultForCouncil || bclUnitNotice || assignedToRole);
    })
    .map((item) => {
      const n = { ...DEFAULT_NOTIFICATIONS, ...(workflows[item.block].notifications ?? {}) };
      const sla = slaFor(item);
      const overdue = !!sla?.overdue && n.overdueAlert;
      const dueSoon = !!sla && !sla.overdue && n.remindBeforeDays > 0 && sla.daysLeft <= n.remindBeforeDays;
      const unitResultNotice = isCqttViewer && item.block === "Khối Đơn vị" && !!item.unitResultSentAt;
      const bclUnitNotice = previewRole === "cqdv" && item.block === "Khối Đơn vị" && !!item.officeSummarized && !!item.unitNotifiedAt;
      const show = bclUnitNotice || unitResultNotice || (n.inApp && (n.onArrival || overdue || dueSoon));
      return { item, show, unitResultNotice, bclUnitNotice, tag: bclUnitNotice ? "BCL thông báo" : unitResultNotice ? "Kết quả Khối Đơn vị" : overdue ? slaLabel(sla!) : dueSoon ? `Sắp đến hạn · ${slaLabel(sla!)}` : "", overdue };
    })
    .filter((x) => x.show)
    .sort((a, b) => Number(b.unitResultNotice) - Number(a.unitResultNotice) || notificationTime(b.item.unitResultSentAt ?? b.item.updated) - notificationTime(a.item.unitResultSentAt ?? a.item.updated) || Number(b.overdue) - Number(a.overdue));
  const unread = notifications.length;
  return (
    <div className="flex min-h-screen bg-background">
      <aside className="flex w-[68px] shrink-0 flex-col items-center gap-3 py-4">
        <div className="mb-4 flex h-10 w-10 items-center justify-center text-2xl font-black text-primary">
          V
        </div>
        {side.map((Icon, i) => {
          const navClass = cn(
            "flex h-10 w-10 items-center justify-center rounded-lg text-sidebar-foreground transition-colors hover:bg-sidebar-accent",
            (activeNav === "config" ? i === 0 : i === 5) && "bg-primary text-primary-foreground hover:bg-primary",
          );
          if (i === 0 && canConfigureWorkflow(previewRole))
            return (
              <Link key={i} to="/cau-hinh-luong-duyet" title="Cấu hình luồng duyệt" aria-label="Cấu hình luồng duyệt" className={navClass}>
                <Icon className="h-5 w-5" />
              </Link>
            );
          if (i === 5)
            return (
              <Link key={i} to="/" title="Đánh giá nhiệm vụ" aria-label="Đánh giá nhiệm vụ" className={navClass}>
                <Icon className="h-5 w-5" />
              </Link>
            );
          return (
          <button
            key={i}
            className={navClass}
          >
            <Icon className="h-5 w-5" />
          </button>
          );
        })}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-end justify-between pr-4 pt-3">
          <nav className="flex min-w-0 gap-1 overflow-x-auto">
            {tabs.map((t) => (
              <span
                key={t}
                className={cn(
                  "whitespace-nowrap rounded-t-xl px-3 py-3 text-sm text-muted-foreground xl:px-6",
                  t === "Đánh giá" && "bg-card font-medium text-primary",
                )}
              >
                {t}
              </span>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-2 pb-2 xl:gap-4">
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Thông báo"
                aria-expanded={notificationsOpen}
                title="Thông báo"
                onClick={() => setNotificationsOpen((value) => !value)}
              >
                <Bell />
                {unread > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs text-primary-foreground">
                    {unread}
                  </span>
                )}
              </Button>
              {notificationsOpen && (
                <section
                  aria-label="Danh sách thông báo"
                  className="absolute right-0 top-full z-50 mt-2 max-h-96 w-80 overflow-y-auto rounded-lg border bg-card shadow-md"
                >
                  <h2 className="border-b px-4 py-3 text-sm font-semibold">Hồ sơ chờ xử lý</h2>
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-sm text-muted-foreground">Không có thông báo</p>
                  ) : (
                    notifications.map(({ item, tag, overdue, bclUnitNotice }) => (
                      <Button
                        key={item.id}
                        asChild
                        variant="ghost"
                        className="h-auto w-full justify-start whitespace-normal rounded-none border-b px-4 py-3 text-left"
                      >
                        <Link
                          to={item.unitResultSentAt ? "/" : "/danh-gia/$id"}
                          {...(item.unitResultSentAt ? { search: { view: "ki", block: "Khối Đơn vị", council: "completed" } } : { params: { id: item.id } })}
                          onClick={() => {
                            setNotificationsOpen(false);
                          }}
                        >
                          <span className="block">
                            <span className="block font-semibold">
                              {item.owner} · {bclUnitNotice ? "Thông báo kết quả đánh giá" : item.unitResultSentAt ? "Đã nhận kết quả Khối Đơn vị" : statusLabelOf(item)}
                              {tag && <span className={cn("ml-2 rounded px-1.5 py-0.5 text-[11px] font-medium", overdue ? "bg-primary/10 text-primary" : "bg-amber-100 text-amber-800")}>{tag}</span>}
                            </span>
                            <span className="mt-1 block text-xs text-muted-foreground">
                              {item.id} · {item.unit}
                            </span>
                            <span className="mt-1 block text-xs text-primary">
                              Chờ vai trò hiện tại xử lý
                            </span>
                          </span>
                        </Link>
                      </Button>
                    ))
                  )}
                </section>
              )}
            </div>
            <div className="flex items-end gap-2" aria-label="Chọn vai trò và phòng ban">
              <div className="flex flex-col gap-1">
                <span className="px-1 text-[11px] font-medium text-muted-foreground">Vai trò</span>
                <select
                  aria-label="Chọn vai trò"
                  value={roleGroup}
                  onChange={(event) => {
                    const nextGroup = event.target.value as RoleGroup;
                    setRoleGroup(nextGroup);
                    setPreviewRole(roleOptionsOf(nextGroup)[0]?.role ?? previewRole);
                    setNotificationsOpen(false);
                  }}
                  className="h-9 w-32 rounded-md border border-input bg-card px-2 text-sm 2xl:w-36"
                >
                  <option value="cqdv">CQ/CQĐV</option>
                  <option value="support">Tổ giúp việc</option>
                  <option value="council">CQTT</option>
                  <option value="strategy">Ban Chiến lược</option>
                  {roleGroup === "other" && <option value="other">Vai trò khác</option>}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <span className="px-1 text-[11px] font-medium text-muted-foreground">Phòng/Ban</span>
                <select
                  aria-label="Chọn phòng ban"
                  value={selectedRoleOption}
                  onChange={(event) => {
                    setPreviewRole(event.target.value as PreviewRole);
                    setNotificationsOpen(false);
                  }}
                  className="h-9 w-40 rounded-md border border-input bg-card px-2 text-sm 2xl:w-48"
                >
                  {roleOptions.map(({ role, label }) => <option key={role} value={role}>{label}</option>)}
                </select>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
                ĐT
              </div>
              <div className="hidden text-sm leading-tight 2xl:block">
                <div className="font-medium">{ROLES[previewRole]}</div>
                <div className="text-xs text-muted-foreground">Xem mẫu theo vai trò</div>
              </div>
            </div>
            <MoreVertical className="h-5 w-5 text-muted-foreground" />
          </div>
        </header>
        <main className="mr-4 mb-4 flex-1 rounded-b-xl rounded-tr-xl bg-card px-4 py-4">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Link to="/" className="hover:text-foreground">
                  Trang chủ
                </Link>
                <span>›</span>
                {crumbs}
              </div>
              <h1 className="mt-1 text-xl font-semibold">{title}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

/** Màu ô tích theo trạng thái (kiểu bộ lọc Trạng thái của VOffice: tích thì tô màu của trạng thái). */
export const toneBoxColor: Record<string, string> = {
  pending: "#EAB308",
  review: "#8B5CF6",
  council: "#F97316",
  warning: "#F59E0B",
  info: "#60A5FA",
  danger: "#EF4444",
  success: "#22C55E",
  muted: "#9CA3AF",
};
const toneCls = {
  pending:
    "border-yellow-300 bg-yellow-50 text-yellow-800 dark:border-yellow-700 dark:bg-yellow-950 dark:text-yellow-200",
  review:
    "border-violet-300 bg-violet-50 text-violet-700 dark:border-violet-700 dark:bg-violet-950 dark:text-violet-200",
  council:
    "border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-700 dark:bg-orange-950 dark:text-orange-200",
  warning: "border-warning/40 bg-warning-soft text-warning",
  info: "border-info/40 bg-info-soft text-info",
  danger: "border-primary/40 bg-danger-soft text-primary",
  success: "border-success/40 bg-success-soft text-success",
  muted: "border-border bg-muted text-muted-foreground",
};
export const statusStepClasses = {
  pending: "border-yellow-500 bg-yellow-500 text-yellow-950",
  info: "border-info bg-info text-white",
  review: "border-violet-600 bg-violet-600 text-white",
  council: "border-orange-600 bg-orange-600 text-white",
  warning: "border-amber-500 bg-amber-500 text-amber-950",
  danger: "border-primary bg-primary text-white",
  success: "border-success bg-success text-white",
  muted: "border-border bg-muted text-muted-foreground",
};
export function StatusPill({
  tone,
  children,
}: {
  tone: keyof typeof toneCls;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap rounded-md border px-2 py-0.5 text-sm",
        toneCls[tone],
      )}
    >
      {children}
    </span>
  );
}
