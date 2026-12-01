import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Download, FileSpreadsheet, FileText, Plus, Send } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEvaluations } from "@/components/evaluation-context";

const documents = [
  { name: "BCL_Tong hop cham diem Q3.2026 cac don vi.docx", type: "DOCX", url: "./signing/BCL_Tong%20hop%20cham%20diem%20Q3.2026%20cac%20don%20vi.docx" },
  { name: "Tong_hop_diem_cac_don_vi_Q3.2026_generated.xlsx", type: "XLSX", url: "./signing/Tong_hop_diem_cac_don_vi_Q3.2026_generated.xlsx" },
] as const;
const BCL_SIGNER = { signer: "Trưởng Ban Chiến lược", title: "Ban Chiến lược - Trưởng ban" };

export const Route = createFileRoute("/soan-trinh-ky-bcl")({ component: BclSigningPage });

function Attachment({ name, type, url }: (typeof documents)[number]) {
  return <div className="flex items-center justify-between gap-3 rounded-md border p-2"><span className="flex min-w-0 items-center gap-2 text-sm"><span className={type === "XLSX" ? "text-emerald-600" : "text-primary"}>{type === "XLSX" ? <FileSpreadsheet className="size-4" /> : <FileText className="size-4" />}</span><span className="truncate">{name}</span></span><a href={url} download={name} className="inline-flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-muted" aria-label={`Tải xuống ${name}`}><Download className="size-4" /></a></div>;
}

function BclSigningPage() {
  const navigate = useNavigate();
  const { evaluations, completeBclSigning } = useEvaluations();
  const [error, setError] = useState("");
  const dropzone = "flex min-h-12 items-center justify-center gap-2 rounded-md border border-dashed bg-muted/25 p-2 text-center text-muted-foreground";
  const field = "block space-y-2 text-sm";
  const heading = (number: number, title: string) => <h2 className="flex items-center gap-3 font-semibold"><span className="grid size-6 place-items-center rounded-full bg-muted text-xs">{number}</span>{title}</h2>;
  const toggle = (label: string) => <label className="inline-flex items-center gap-2 text-sm"><input className="accent-primary" type="checkbox" />{label}</label>;
  return <AppShell title="Chỉnh sửa văn bản trình ký" crumbs={<><span>Ký điện tử</span><span>›</span><span>Văn bản trình ký</span></>}>
    <div className="space-y-4">
      <p className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">Hồ sơ chưa gửi người ký. Kiểm tra file và thông tin, sau đó bấm Trình ký.</p>
      <section className="space-y-4 rounded-lg border bg-card p-4">{heading(1, "Danh sách file")}<div className="grid gap-4 md:grid-cols-3"><div className="space-y-2 text-sm"><h3>File trình ký <span className="text-primary">*</span></h3><div className={dropzone}><FileText className="size-4" />File DOCX và bảng tổng hợp điểm</div>{documents.map((document) => <Attachment key={document.name} {...document} />)}</div><div className="space-y-2 text-sm"><h3>File sở cứ</h3><div className={dropzone}><Plus className="size-4" />Chọn hoặc kéo thả file tại đây</div></div><div className="space-y-2 text-sm"><h3>File biểu mẫu</h3><div className={dropzone}>Biểu mẫu Tổng hợp điểm các đơn vị</div><Attachment {...documents[1]} /></div></div><div className="space-y-2 text-sm"><h3>Văn bản sở cứ</h3><Button type="button" variant="outline" size="sm"><Plus />Chọn văn bản</Button></div></section>
      <section className="space-y-4 rounded-lg border bg-card p-4">{heading(2, "Thông tin chi tiết")}<label className={field}><span>Trích yếu nội dung văn bản <span className="text-primary">*</span></span><Input required defaultValue="Tổng hợp kết quả chấm điểm Quý 3/2026 các đơn vị trong Tập đoàn" /></label><label className={field}><span>Ghi chú <span className="text-primary">*</span></span><Input required defaultValue="Tổng hợp điểm các đơn vị Quý III/2026" /></label><div className="grid gap-4 md:grid-cols-3">{["Độ khẩn", "Độ mật", "Ngành"].map((label) => <label key={label} className={field}><span>{label} <span className="text-primary">*</span></span><select className="h-10 w-full rounded-md border bg-background px-3"><option>{label === "Ngành" ? "Kế hoạch" : "Bình thường"}</option><option>Khẩn</option></select></label>)}</div><div className="grid gap-4 md:grid-cols-2"><label className={field}><span>Hình thức văn bản <span className="text-primary">*</span></span><select className="h-10 w-full rounded-md border bg-background px-3"><option>Công văn</option><option>Tờ trình</option></select></label><label className={field}><span>Ký hiệu văn bản <span className="text-primary">*</span></span><Input required defaultValue="CL-Q3/2026" /></label></div>{toggle("Văn bản Đảng")}</section>
      <section className="space-y-4 rounded-lg border bg-card p-4"><div className="flex flex-wrap justify-between gap-4">{heading(3, "Danh sách cá nhân ký duyệt")}<div className="flex flex-wrap gap-4">{toggle("Phát hành bên ngoài")}{toggle("Trình ký song song")}</div></div><table className="w-full text-left text-sm"><thead className="bg-muted"><tr><th className="p-3">TT</th><th>Ký ban hành</th><th>Đơn vị - Chức danh</th><th>Chữ ký</th></tr></thead><tbody><tr className="border-t"><td className="p-3">1</td><td>{BCL_SIGNER.signer}</td><td>{BCL_SIGNER.title}</td><td><input type="checkbox" checked readOnly aria-label={`Chữ ký ${BCL_SIGNER.signer}`} /></td></tr></tbody></table></section>
      <section className="space-y-4 rounded-lg border bg-card p-4"><div className="flex flex-wrap justify-between gap-4">{heading(4, "Ban hành")}{toggle("Ban hành tự động")}</div><div className="grid gap-4 md:grid-cols-2"><label className={field}><span>Nơi nhận <span className="text-primary">*</span></span><textarea required defaultValue="Các cơ quan, đơn vị liên quan" className="block min-h-16 w-full rounded-md border bg-background p-3" /></label><label className={field}><span>Đơn vị ban hành <span className="text-primary">*</span></span><Input required defaultValue="Ban Chiến lược" /></label></div></section>
      <section className="space-y-4 rounded-lg border bg-card p-4">{heading(5, "Chuyển văn bản")}<div className="grid gap-4 md:grid-cols-3"><label className={field}><span>Danh sách cá nhân nhận văn bản</span><select className="h-10 w-full rounded-md border bg-background px-3"><option>+ Chọn cá nhân nhận</option><option>Trưởng Ban Chiến lược</option></select></label><label className={field}><span>Danh sách đơn vị nhận văn bản</span><select className="h-10 w-full rounded-md border bg-background px-3"><option>+ Chọn đơn vị nhận</option><option>Các đơn vị trong Tập đoàn</option></select></label><label className={field}><span>Danh sách nhóm cá nhân nhận văn bản</span><select className="h-10 w-full rounded-md border bg-background px-3"><option>+ Chọn nhóm cá nhân nhận</option><option>Ban Chiến lược</option></select></label></div></section>
      <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t bg-card p-4">{error && <p role="alert" className="mr-auto text-sm text-primary">{error}</p>}<Button type="button" variant="outline" onClick={() => void navigate({ to: "/", search: { council: "completed" } })}>Hủy</Button><Button type="button" onClick={() => { const ids = evaluations.filter((e) => e.block === "Khối Đơn vị" && e.officeSummarized).map((e) => e.id); const issue = completeBclSigning(ids); if (issue) setError(issue); else void navigate({ to: "/", search: { council: "submitted" } }); }}><Send />Trình ký</Button></div>
    </div>
  </AppShell>;
}
