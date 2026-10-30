import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Bell, Calendar, CalendarCheck, ClipboardList, FileText, LayoutGrid, MoreVertical, PenLine, Settings, UserSquare } from "lucide-react";
import { cn } from "@/lib/utils";

const side = [Settings, CalendarCheck, PenLine, FileText, Calendar, ClipboardList, UserSquare, LayoutGrid];
const tabs = ["Điều hành", "Thực hiện", "Đánh giá", "KPI HIỆU SUẤT CÔNG VIỆC", "Quản lý nhóm nhiệm vụ"];

export function AppShell({ children, crumbs, title, actions }: { children: ReactNode; crumbs: ReactNode; title: string; actions?: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background">
      <aside className="flex w-[68px] shrink-0 flex-col items-center gap-3 py-4">
        <div className="mb-4 flex h-10 w-10 items-center justify-center text-2xl font-black text-primary">V</div>
        {side.map((Icon, i) => (
          <button key={i} className={cn("flex h-10 w-10 items-center justify-center rounded-lg text-sidebar-foreground transition-colors hover:bg-sidebar-accent", i === 5 && "bg-primary text-primary-foreground hover:bg-primary")}>
            <Icon className="h-5 w-5" />
          </button>
        ))}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-end justify-between pr-4 pt-3">
          <nav className="flex gap-1">
            {tabs.map((t) => (
              <span key={t} className={cn("rounded-t-xl px-6 py-3 text-sm text-muted-foreground", t === "Đánh giá" && "bg-card font-medium text-primary")}>{t}</span>
            ))}
          </nav>
          <div className="flex items-center gap-4 pb-2">
            <Bell className="h-5 w-5 text-muted-foreground" />
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">ĐT</div>
              <div className="text-sm leading-tight">
                <div className="font-medium">Đinh Ngọc Tuấn</div>
                <div className="text-xs text-muted-foreground">Lãnh đạo VTS</div>
              </div>
            </div>
            <MoreVertical className="h-5 w-5 text-muted-foreground" />
          </div>
        </header>
        <main className="mr-4 mb-4 flex-1 rounded-b-xl rounded-tr-xl bg-card px-4 py-4">
          <div className="mb-4 flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Link to="/" className="hover:text-foreground">Trang chủ</Link><span>›</span>{crumbs}
              </div>
              <h1 className="mt-1 text-xl font-semibold">{title}</h1>
            </div>
            <div className="flex items-center gap-2">{actions}</div>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

const toneCls = {
  warning: "border-warning/40 bg-warning-soft text-warning",
  info: "border-info/40 bg-info-soft text-info",
  danger: "border-primary/40 bg-danger-soft text-primary",
  success: "border-success/40 bg-success-soft text-success",
  muted: "border-border bg-muted text-muted-foreground",
};
export function StatusPill({ tone, children }: { tone: keyof typeof toneCls; children: ReactNode }) {
  return <span className={cn("inline-block whitespace-nowrap rounded-md border px-2 py-0.5 text-sm", toneCls[tone])}>{children}</span>;
}
