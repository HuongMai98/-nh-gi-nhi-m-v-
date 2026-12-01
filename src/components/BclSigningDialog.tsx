import { Download, FileSpreadsheet, FileText, Menu, Minus, MoreVertical, Plus, Printer, RotateCw, Send } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cqttTotal, rating, type Evaluation, type Ki } from "@/lib/evaluation";

type BclSigningDialogProps = { open: boolean; onOpenChange: (open: boolean) => void; onSent: () => void; evaluations: Evaluation[] };

const docs = [
  { type: "docx", name: "BCL_Tong hop cham diem Q3.2026 cac don vi.docx", label: "BCL_Tong hop cham diem Q3.2026 cac don vi", url: "./signing/BCL_Tong%20hop%20cham%20diem%20Q3.2026%20cac%20don%20vi.docx" },
  { type: "xlsx", name: "Tong_hop_diem_cac_don_vi_Q3.2026_generated.xlsx", label: "Tổng hợp điểm các đơn vị Quý III/2026", url: "./signing/Tong_hop_diem_cac_don_vi_Q3.2026_generated.xlsx" },
] as const;

function BclProposalPreview() {
  return <div lang="vi" style={{ fontFamily: "Arial, Tahoma, sans-serif", fontKerning: "none" }} className="mx-auto min-h-[860px] w-[760px] bg-white px-14 py-12 text-[13pt] leading-[1.15] text-slate-900 shadow-sm">
    <div className="grid grid-cols-2 border border-slate-300 text-center">
      <div className="border-r border-slate-300 px-4 py-1"><p className="font-bold">TẬP ĐOÀN CÔNG NGHIỆP - VIỄN THÔNG QUÂN ĐỘI</p><p className="font-bold">BAN CHIẾN LƯỢC</p><p className="mt-4">Số: &nbsp;&nbsp;&nbsp;&nbsp; /CL</p><p className="mt-1 text-left">V/v tổng hợp kết quả chấm điểm Quý 3/2026 các đơn vị trong Tập đoàn</p></div>
      <div className="px-4 py-1"><p className="font-bold">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p><p className="font-bold">Độc lập - Tự do - Hạnh phúc</p><p className="mt-5 italic">Hà Nội, ngày &nbsp;&nbsp; tháng &nbsp;&nbsp; năm</p></div>
    </div>
    <div className="mx-auto mt-8 grid w-[420px] grid-cols-[110px_1fr] border border-slate-300"><div className="border-r border-slate-300 px-3 py-2">Kính gửi:</div><div className="px-3 py-2">- Cơ quan Chính trị;<br />- Văn phòng;<br />- Ban Tổ chức Nhân lực.</div></div>
    <div className="mt-8 space-y-3 text-justify italic"><p className="indent-8">Căn cứ rà soát kết quả thực hiện Phiếu giao nhiệm vụ, chấm điểm Quý 3/2026 từ các cơ quan, đơn vị trình cấp Phó Tổng Giám đốc chuyên trách phê duyệt;</p><p className="indent-8">Căn cứ chức năng, nhiệm vụ của Ban Chiến lược.</p></div>
    <div className="mt-4 space-y-3 text-justify"><p className="indent-8">Ban Chiến lược phối hợp với các cơ quan liên quan giám sát, thẩm định kết quả Phiếu giao nhiệm vụ đơn vị Quý 3/2026 theo các nội dung, kết quả đánh giá đã thống nhất sơ bộ giữa cơ quan và đơn vị khi thực hiện trình ký các Phó Tổng Giám đốc Tập đoàn phê duyệt.</p><p className="indent-8">Chi tiết tổng hợp kết quả đánh giá Quý 3/2026 trình Ban Tổng Giám đốc Tập đoàn theo Phụ lục đính kèm.</p></div>
    <p className="mt-5 text-center">Trân trọng!</p>
    <div className="mt-2 grid grid-cols-2 border border-slate-300"><div className="min-h-20 border-r border-slate-300 px-3 py-2 italic"><b>Nơi nhận:</b><br />- Như trên;<br />- Lưu: CL, Quân (03).</div><div className="px-3 py-2 text-center"><b className="text-base">TRƯỞNG BAN</b></div></div>
  </div>;
}

function BclDocumentPreview() {
  return <div className="mx-auto flex min-h-[780px] w-[760px] flex-col items-center justify-center bg-white px-16 py-14 text-center text-slate-900 shadow-sm">
    <FileText className="mb-5 size-16 text-primary" />
    <h2 className="text-xl font-semibold">BCL_Tong hop cham diem Q3.2026 cac don vi</h2>
    <p className="mt-3 max-w-xl text-sm text-muted-foreground">
      Đang sử dụng tài liệu DOCX gốc. Nhấn biểu tượng tải xuống bên cạnh tài liệu để mở đúng font, dấu tiếng Việt và bố cục Word.
    </p>
  </div>;
}

function BclSpreadsheetPreview({ evaluations }: { evaluations: Evaluation[] }) {
  const rows = evaluations.map((evaluation) => ({ ...evaluation, score: cqttTotal(evaluation) ?? evaluation.councilScore ?? evaluation.approvedScore ?? 0, ki: evaluation.approvedKi ?? evaluation.ki ?? rating(cqttTotal(evaluation) ?? evaluation.councilScore ?? evaluation.approvedScore ?? 0).ki }));
  const kinds: Ki[] = ["A+", "A", "B", "C", "D"];
  const total = rows.length;
  const summary = kinds.map((ki) => ({ ki, people: rows.filter((row) => row.ki === ki).length }));
  return <div className="mx-auto min-w-[1280px] bg-white p-5 font-serif text-[10px] leading-tight text-slate-900 shadow-sm">
    <div className="grid grid-cols-2 text-center"><div className="px-4 py-1"><p className="font-bold">TẬP ĐOÀN CÔNG NGHIỆP- VIỄN THÔNG QUÂN ĐỘI</p><p className="font-bold">BAN CHIẾN LƯỢC</p></div><div className="border-l border-slate-300 px-4 py-1"><p className="font-bold">CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM</p><p className="font-bold">Độc lập - Tự do - Hạnh phúc</p><p className="italic">Hà Nội, ngày &nbsp;&nbsp; tháng &nbsp;&nbsp; năm 2026</p></div></div>
    <h2 className="mt-3 text-center text-[11px] font-bold">BM 01: Tổng hợp kết quả đánh giá mức độ hoàn thành nhiệm vụ/công việc của Chỉ huy Cơ quan, đơn vị Quý III năm 2026 trình Ban TĐG Tập đoàn phê duyệt</h2><div className="mt-1 text-center">Kỳ đánh giá: <b>{rows[0]?.period ?? "Quý III"}</b><span className="ml-20">Năm: <b>2026</b></span></div>
    <div className="mt-4 font-bold">I. Tổng hợp kết quả đánh giá, xếp loại</div>
    <table className="mt-1 w-[620px] border-collapse text-center"><thead><tr className="bg-teal-700 text-white"><th className="border p-1">Xếp loại Ki</th><th className="border p-1">Tỷ lệ xếp loại Ki</th><th className="border p-1">Số người</th><th className="border p-1">Điểm đánh giá</th></tr></thead><tbody>{[...summary, { ki: "K" as Ki, people: rows.filter((row) => row.ki === "K").length }].map(({ ki, people }) => <tr key={ki}><td className="border p-1 font-bold">{ki}</td><td className="border p-1">{total ? Math.round((people / total) * 100) : 0}%</td><td className="border p-1">{people}</td><td className="border p-1">{ki === "A+" ? "4,5 ≤ Đquý/năm ≤ 5 điểm" : ki === "A" ? "3,5 ≤ Đquý/năm < 4,5 điểm" : ki === "B" ? "2,5 ≤ Đquý/năm < 3,5 điểm" : ki === "C" ? "2 ≤ Đquý/năm < 2,5 điểm" : ki === "D" ? "Đquý/năm < 2 điểm" : "Không đánh giá"}</td></tr>)}<tr className="bg-green-50 font-bold"><td className="border p-1">Tổng:</td><td className="border p-1">100%</td><td className="border p-1">{total}</td><td className="border p-1" /></tr></tbody></table>
    <div className="mt-4 font-bold">II. Danh sách chi tiết</div><table className="mt-1 w-full border-collapse"><thead><tr className="bg-teal-700 text-white"><th rowSpan={2} className="border p-1">Thứ hạng cũ</th><th rowSpan={2} className="border p-1">STT</th><th rowSpan={2} className="border p-1">Mã nhân viên</th><th rowSpan={2} className="border p-1 text-left">Họ và Tên</th><th rowSpan={2} className="border p-1 text-left">Chức danh</th><th rowSpan={2} className="border p-1 text-left">Đơn vị</th><th colSpan={5} className="border p-1">Kết quả hoàn thành nhiệm vụ/công việc Quý III/2026</th></tr><tr className="bg-teal-700 text-white"><th className="border p-1">Điểm đánh giá</th><th className="border p-1">Xếp loại kết quả thực hiện mục tiêu nhiệm vụ/công việc</th><th className="border p-1">Tuân thủ địa điểm làm việc</th><th className="border p-1">Tuân thủ Nội quy lao động</th><th className="border p-1">Xếp loại Ki</th></tr></thead><tbody>{rows.map((row, index) => <tr key={row.id}><td className="border p-1 text-center">—</td><td className="border p-1 text-center">{index + 1}</td><td className="border p-1 text-center">{row.employeeId ?? "—"}</td><td className="border p-1">{row.owner}</td><td className="border p-1">{row.jobTitle ?? "Chỉ huy cơ quan/đơn vị"}</td><td className="border p-1">{row.unit}</td><td className="border p-1 text-center">{row.score ? row.score.toFixed(2) : "—"}</td><td className="border p-1 text-center">{row.ki === "C" ? "Gần đạt yêu cầu" : row.ki === "B" ? "Đạt yêu cầu" : row.ki === "D" ? "Không đạt yêu cầu" : row.ki === "K" ? "Không đánh giá" : "Vượt yêu cầu"}</td><td className="border p-1 text-center">Tuân thủ</td><td className="border p-1 text-center">Tuân thủ</td><td className="border p-1 text-center font-bold">{row.ki}</td></tr>)}</tbody></table><div className="mt-3 text-right font-bold">BAN CHIẾN LƯỢC</div>
  </div>;
}

export function BclSigningDialog({ open, onOpenChange, onSent, evaluations }: BclSigningDialogProps) {
  const [active, setActive] = useState(0);
  const current = docs[active] ?? docs[0]!;
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="flex max-h-[95dvh] w-[calc(100%-2rem)] max-w-[1400px] flex-col gap-0 overflow-hidden bg-card p-0" aria-describedby={undefined}>
      <DialogHeader className="border-b px-6 py-4 pr-12"><DialogTitle>Trình ký công văn</DialogTitle></DialogHeader>
      <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Tài liệu trình ký</h3>
          <ul className="space-y-2" aria-label="Tài liệu trình ký công văn">
            {docs.map((doc, index) => <li key={doc.name} className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm ${index === active ? "border-primary bg-accent" : "bg-card"}`}>
              <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => setActive(index)} aria-pressed={index === active}>
                {doc.type === "xlsx" ? <FileSpreadsheet className="size-4 shrink-0 text-success" /> : <FileText className="size-4 shrink-0 text-primary" />}
                <span className="min-w-0"><span className="block truncate font-medium">{doc.label}</span><span className="block truncate text-xs text-muted-foreground">{doc.name}</span></span>
              </button>
              <a href={doc.url} download={doc.name} className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground" title={`Tải xuống ${doc.name}`} aria-label={`Tải xuống ${doc.name}`}><Download className="size-4" /></a>
            </li>)}
          </ul>
        </section>
        <div className="flex min-h-[60vh] flex-col overflow-hidden rounded-lg bg-[#2f2f2f]">
          <div className="flex h-14 items-center gap-4 bg-[#3b3b3b] px-4 text-white"><Menu className="size-5" /><span className="max-w-64 truncate text-sm font-semibold">{current.name}</span><span className="ml-2 border-l border-white/20 pl-4 text-sm">1 / 1</span><span className="ml-2 text-sm text-white/70">−</span><span className="rounded bg-[#242424] px-2 py-1 text-xs">62%</span><span className="text-sm text-white/70">＋</span><span className="ml-auto flex items-center gap-4 text-white/80"><RotateCw className="size-4" /><Download className="size-4" /><Printer className="size-4" /><MoreVertical className="size-4" /></span></div>
          <div className="grid min-h-[60vh] flex-1 grid-cols-[180px_minmax(0,1fr)]">
            <div className="border-r border-white/10 bg-[#292929] p-5"><div className="mx-auto h-28 w-24 bg-white p-2 shadow-sm"><div className="h-2 w-full bg-teal-700" /><div className="mt-2 h-1 w-3/4 bg-slate-300" /><div className="mt-2 grid grid-cols-3 gap-1">{Array.from({ length: 12 }).map((_, i) => <span key={i} className="h-1 bg-slate-200" />)}</div></div><div className="mt-3 text-center text-xs text-white">1</div></div>
            <div className="overflow-auto bg-[#2f2f2f] p-7"><div className="mx-auto min-h-[660px] w-fit min-w-full bg-white shadow-lg"><iframe src={current.type === "docx" ? "./signing/BCL_Tong%20hop%20cham%20diem%20Q3.2026%20cac%20don%20vi.pdf" : "./signing/Tong_hop_diem_cac_don_vi_Q3.2026_generated.pdf"} title={current.type === "docx" ? "Xem trước BCL Tổng hợp chấm điểm Quý 3/2026 các đơn vị" : "Xem trước Tổng hợp điểm các đơn vị"} className="h-[780px] min-w-[1120px] w-full border-0 bg-white" /></div></div>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2 border-t px-6 py-4"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Hủy</Button><Button type="button" onClick={() => { onSent(); onOpenChange(false); }}><Send />Gửi trình ký</Button></div>
    </DialogContent>
  </Dialog>;
}
