import { useState } from "react";
import { Link } from "react-router-dom";
import PracticePanel from "../components/PracticePanel";
import ExamBank from "../components/ExamBank";

export default function Thpt() {
  const [tab, setTab] = useState<"lt" | "bt" | "dt">("lt");
  const items = [
    ["/tu-vung", "Kho từ vựng", "Từ vựng theo cấp độ A2–C1, chủ đề và mức độ quan trọng trong thi cử."],
    ["/ngu-phap", "21 chuyên đề ngữ pháp", "Lý thuyết, công thức, lỗi thường gặp và mẹo làm bài."],
    ["/on-tap", "Flashcard và ôn tập", "Ôn từ vựng bằng thẻ ghi nhớ lặp lại ngắt quãng."],
  ];
  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-lg border border-line bg-surface p-1 text-sm font-medium">
        {([["lt", "Ôn lý thuyết"], ["bt", "Bài tập"], ["dt", "Đề thi"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`min-h-[40px] flex-1 rounded-md ${tab === k ? "bg-brand text-brand-ink" : "text-muted"}`}>{l}</button>
        ))}
      </div>
      {tab === "lt" && (
        <div className="space-y-3">
          <p className="text-sm text-muted">Module THPT dùng chung kho từ vựng, ngữ pháp và hệ thống ôn tập với toàn bộ website, không có dữ liệu trùng lặp.</p>
          {items.map(([to, t, d]) => <Link key={to} to={to} className="card block hover:bg-line/30"><div className="font-semibold">{t}</div><div className="text-sm text-muted">{d}</div></Link>)}
        </div>
      )}
      {tab === "bt" && <PracticePanel module="thpt" allKindsLabel="Tổng hợp từ vựng và ngữ pháp (mọi dạng)"
        emptyText="Chưa có bài tập THPT nào. Admin nhập câu hỏi bằng file ở trang Admin (Giai đoạn 8)." />}
      {tab === "dt" && <ExamBank module="thpt" emptyText="Chưa có đề nào trong ngân hàng đề. Admin tải đề lên ở trang Admin (Giai đoạn 8)." />}
    </div>
  );
}
