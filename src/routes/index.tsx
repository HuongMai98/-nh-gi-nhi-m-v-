import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BarChart3, Eye, KanbanSquare, List, Plus, RefreshCw, Search, SlidersHorizontal, Star } from "lucide-react";
import { AppShell, StatusPill } from "@/components/AppShell";
import { EVALUATIONS, STATUS, STEPS, rating, totalScore, type Step } from "@/lib/evaluation";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Đánh giá nhiệm vụ – vOffice" },
      { name: "description", content: "Danh sách phiếu đánh giá kết quả thực hiện nhiệm vụ theo kỳ." },
      { property: "og:title", content: "Đánh giá nhiệm vụ – vOffice" },
      { property: "og:description", content: "Danh sách phiếu đánh giá kết quả thực hiện nhiệm vụ theo kỳ." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const [filter, setFilter] = useState<Set<Step>>(new Set(STEPS.map((s) => s.key)));
  const [block, setBlock] = useState<"all" | "Khối Cơ quan" | "Khối Đơn vị">("all");
  const [q, setQ] = useState("");
  const rows = useMemo(
    () => EVALUATIONS.filter((e) => filter.has(e.step) && (block === "all" || e.block === block) && e.unit.toLowerCase().includes(q.toLowerCase())),
    [filter, block, q],
  );
  const toggle = (k: Step) => setFilter((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });

  return (
    <AppShell
      crumbs={<span>Đánh giá</span>}
      title="Đánh giá nhiệm vụ"
      actions={<>
        <button className="rounded-lg border p-2.5 text-muted-foreground"><RefreshCw className="h-4 w-4" /></button>
        <button className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"><Plus className="h-4 w-4" />Tạo kỳ đánh giá</button>
      </>}
    >
      <div className="mb-4 flex gap-1 border-b">
        {[[BarChart3, "Biểu đồ"], [List, "Danh sách"], [KanbanSquare, "Kanban"]].map(([I, l], i) => {
          const Icon = I as typeof List;
          return <span key={i} className={cn("flex items-center gap-2 px-4 py-3 text-sm", i === 1 ? "border-b-2 border-primary font-medium text-primary" : "text-muted-foreground")}><Icon className="h-4 w-4" />{l as string}</span>;
        })}
      </div>

      <div className="flex gap-4">
        <aside className="w-60 shrink-0 rounded-lg bg-muted/60 p-4 text-sm">
          <div className="mb-3 font-medium">Kỳ đánh giá</div>
          <select className="mb-5 w-full rounded-md border bg-card px-3 py-2"><option>Quý III/2026</option><option>Quý II/2026</option></select>
          <div className="mb-3 border-b pb-3 font-medium">Bước xử lý</div>
          <div className="space-y-3">
            {STEPS.map((s) => (
              <label key={s.key} className="flex cursor-pointer items-center gap-2.5">
                <input type="checkbox" checked={filter.has(s.key)} onChange={() => toggle(s.key)} className="h-4 w-4 accent-primary" />
                <span>{STATUS[s.key].label}</span>
                <span className="ml-auto text-xs text-muted-foreground">{EVALUATIONS.filter((e) => e.step === s.key).length}</span>
              </label>
            ))}
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex w-80 items-center gap-2 rounded-md border border-primary/30 px-3 py-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tên cơ quan / đơn vị" className="flex-1 bg-transparent text-sm outline-none" />
            </div>
            <button className="rounded-md border p-2"><SlidersHorizontal className="h-4 w-4 text-muted-foreground" /></button>
            <div className="ml-auto flex rounded-lg bg-muted p-1 text-sm">
              {(["all", "Khối Cơ quan", "Khối Đơn vị"] as const).map((b) => (
                <button key={b} onClick={() => setBlock(b)} className={cn("rounded-md px-5 py-1.5", block === b ? "bg-card font-medium text-primary shadow-sm" : "text-muted-foreground")}>{b === "all" ? "Tất cả" : b}</button>
              ))}
            </div>
          </div>

          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs font-medium text-foreground">
              <tr>{["Mã phiếu", "Cơ quan / Đơn vị", "Khối", "Hạn đánh giá", "Tự ĐG", "QLTT ĐG", "Xếp loại", "Trạng thái", "Thao tác"].map((h) => <th key={h} className="px-3 py-3 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((e) => {
                const mgr = e.criteria[0]?.manager !== undefined ? totalScore(e.criteria, "manager") : null;
                return (
                  <tr key={e.id} className="border-b hover:bg-muted/40">
                    <td className="px-3 py-4 text-muted-foreground">{e.id}</td>
                    <td className="px-3 py-4"><Link to="/danh-gia/$id" params={{ id: e.id }} className="font-medium hover:text-primary">{e.unit}</Link><div className="text-xs text-muted-foreground">{e.owner}</div></td>
                    <td className="px-3 py-4">{e.block}</td>
                    <td className="px-3 py-4">{e.deadline}</td>
                    <td className="px-3 py-4 font-medium">{totalScore(e.criteria, "self").toFixed(2)}</td>
                    <td className="px-3 py-4 font-medium">{mgr?.toFixed(2) ?? "—"}</td>
                    <td className="px-3 py-4">{mgr ? <span className="font-semibold text-primary">{rating(mgr).ki}</span> : "—"}</td>
                    <td className="px-3 py-4"><StatusPill tone={STATUS[e.step].tone}>{STATUS[e.step].label}</StatusPill></td>
                    <td className="px-3 py-4">
                      <div className="flex gap-3 text-muted-foreground">
                        <Link to="/danh-gia/$id" params={{ id: e.id }} title="Xem / chấm điểm"><Star className="h-4 w-4 hover:text-primary" /></Link>
                        <Link to="/danh-gia/$id" params={{ id: e.id }} title="Xem chi tiết"><Eye className="h-4 w-4 hover:text-primary" /></Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
