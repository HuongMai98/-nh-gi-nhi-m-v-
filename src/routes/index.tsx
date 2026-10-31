import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BarChart3, Eye, KanbanSquare, List, Plus, RefreshCw, Search, SlidersHorizontal, Star } from "lucide-react";
import { AppShell, StatusPill } from "@/components/AppShell";
import { ASSIGNING_UNIT, STATUS, STEPS, canSelfEvaluate, mockPerformerFor, managerEvaluationTotal, rating, totalScore, type Step } from "@/lib/evaluation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CreateEvaluationDialog } from "@/components/CreateEvaluationDialog";
import { useEvaluations } from "@/components/evaluation-context";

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
  const { evaluations, previewRole } = useEvaluations();
  const [createOpen, setCreateOpen] = useState(false);
  const [created, setCreated] = useState("");
  const [period, setPeriod] = useState("Quý III/2026");
  const [filter, setFilter] = useState<Set<Step>>(new Set(STEPS.map((s) => s.key)));
  const [block, setBlock] = useState<"all" | "Khối Cơ quan" | "Khối Đơn vị">("all");
  const [q, setQ] = useState("");
  const rows = useMemo(
    () => evaluations.filter((e) => e.period === period && filter.has(e.step) && (block === "all" || e.block === block) && `${e.unit} ${e.owner} ${ASSIGNING_UNIT.name}`.toLowerCase().includes(q.toLowerCase())),
    [evaluations, period, filter, block, q],
  );
  const toggle = (k: Step) => setFilter((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });

  return (
    <AppShell
      crumbs={<span>Đánh giá</span>}
      title="Đánh giá nhiệm vụ"
      actions={<>
        <button className="rounded-lg border p-2.5 text-muted-foreground"><RefreshCw className="h-4 w-4" /></button>
        <Button onClick={() => { setCreated(""); setCreateOpen(true); }} className="h-10"><Plus />Tạo đánh giá</Button>
      </>}
    >
      {createOpen && <CreateEvaluationDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={(evaluation) => { setCreated(`Đã tạo phiếu ${evaluation.id}`); setPeriod(evaluation.period); setQ(""); setBlock("all"); setFilter(new Set(STEPS.map((step) => step.key))); }} />}
      {created && <div role="status" className="mb-4 rounded-md border border-success/40 bg-success-soft px-4 py-3 text-sm text-success">{created}</div>}
      <div className="mb-4 flex gap-1 border-b">
        {[[BarChart3, "Biểu đồ"], [List, "Danh sách"], [KanbanSquare, "Kanban"]].map(([I, l], i) => {
          const Icon = I as typeof List;
          return <span key={i} className={cn("flex items-center gap-2 px-4 py-3 text-sm", i === 1 ? "border-b-2 border-primary font-medium text-primary" : "text-muted-foreground")}><Icon className="h-4 w-4" />{l as string}</span>;
        })}
      </div>

      <div className="flex gap-4">
        <aside className="w-60 shrink-0 rounded-lg bg-muted/60 p-4 text-sm">
          <div className="mb-3 font-medium">Kỳ đánh giá</div>
          <select aria-label="Kỳ đánh giá" value={period} onChange={(event) => setPeriod(event.target.value)} className="mb-5 w-full rounded-md border bg-card px-3 py-2">{Array.from(new Set(["Quý III/2026", "Quý II/2026", ...evaluations.map((evaluation) => evaluation.period)])).map((value) => <option key={value}>{value}</option>)}</select>
          <div className="mb-3 border-b pb-3 font-medium">Bước xử lý</div>
          <div className="space-y-3">
            {STEPS.map((s) => (
              <label key={s.key} className="flex cursor-pointer items-center gap-2.5">
                <input type="checkbox" checked={filter.has(s.key)} onChange={() => toggle(s.key)} className="h-4 w-4 accent-primary" />
                <span>{STATUS[s.key].label}</span>
                <span className="ml-auto text-xs text-muted-foreground">{evaluations.filter((e) => e.period === period && e.step === s.key).length}</span>
              </label>
            ))}
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <div className="flex min-w-0 w-80 items-center gap-2 rounded-md border border-primary/30 px-3 py-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Người thực hiện / Đơn vị" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
            </div>
            <button className="rounded-md border p-2"><SlidersHorizontal className="h-4 w-4 text-muted-foreground" /></button>
            <div className="ml-auto flex rounded-lg bg-muted p-1 text-sm">
              {(["all", "Khối Cơ quan", "Khối Đơn vị"] as const).map((b) => (
                <button key={b} onClick={() => setBlock(b)} className={cn("rounded-md px-5 py-1.5", block === b ? "bg-card font-medium text-primary shadow-sm" : "text-muted-foreground")}>{b === "all" ? "Tất cả" : b}</button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto"><table className="w-full min-w-[1200px] text-sm">
            <thead className="bg-muted text-left text-xs font-medium text-foreground">
              <tr>{["Mã phiếu", "Người thực hiện", "Đơn vị giao", "Đơn vị thực hiện", "Khối", "Hạn đánh giá", "Tự ĐG", "QLTT ĐG", "Xếp loại", "Trạng thái", "Thao tác"].map((h) => <th key={h} className="px-3 py-3 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={11} className="py-10 text-center text-muted-foreground">Không có phiếu đánh giá phù hợp</td></tr>}
              {rows.map((e) => {
                const mgr = managerEvaluationTotal(e);
                return (
                  <tr key={e.id} className="border-b hover:bg-muted/40">
                    <td className="px-3 py-4 text-muted-foreground">{e.id}</td>
                    <td className="px-3 py-4"><Link to="/danh-gia/$id" params={{ id: e.id }} className="font-medium hover:text-primary">{e.owner}</Link></td>
                    <td className="px-3 py-4" title={ASSIGNING_UNIT.name}>{ASSIGNING_UNIT.label}</td>
                    <td className="max-w-64 px-3 py-4"><Link to="/danh-gia/$id" params={{ id: e.id }} className="hover:text-primary">{e.unit}</Link></td>
                    <td className="px-3 py-4">{e.block}</td>
                    <td className="px-3 py-4">{e.deadline}</td>
                    <td className="px-3 py-4 font-medium">{totalScore(e.criteria, "self").toFixed(2)}</td>
                    <td className="px-3 py-4 font-medium">{mgr?.toFixed(2) ?? "—"}</td>
                    <td className="px-3 py-4">{mgr ? <span className="font-semibold text-primary">{rating(mgr).ki}</span> : "—"}</td>
                    <td className="px-3 py-4"><StatusPill tone={STATUS[e.step].tone}>{STATUS[e.step].label}</StatusPill></td>
                    <td className="px-3 py-4">
                      <div className="flex gap-3 text-muted-foreground">
                        {previewRole === "performer" && !e.selfSubmittedAt && canSelfEvaluate(e, mockPerformerFor(e)) && <Button asChild variant="ghost" size="icon"><Link to="/danh-gia/$id" params={{ id: e.id }} title="Tự đánh giá" aria-label={`Tự đánh giá ${e.id}`}><Star /></Link></Button>}
                        {previewRole === "manager" && e.step === "manager" && <Button asChild variant="outline" size="sm"><Link to="/danh-gia/$id" params={{ id: e.id }}>Đánh giá</Link></Button>}
                        <Link to="/danh-gia/$id" params={{ id: e.id }} title="Xem chi tiết"><Eye className="h-4 w-4 hover:text-primary" /></Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </div>
      </div>
    </AppShell>
  );
}
