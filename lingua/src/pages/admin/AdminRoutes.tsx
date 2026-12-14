import { Link, Navigate, Route, Routes, useParams } from "react-router-dom";
import { BackupRestore, FilesSection, ImportHistory, UsersManager } from "./System";
import { ExamManager, GrammarManager, QuestionManager, VocabManager } from "./Managers";

const SECTIONS: [string, string, string][] = [
  ["tu-vung", "1. Quản lý từ vựng", "Tìm, sửa, ẩn, xóa, thêm từ."],
  ["chuyen-de-chinh", "2. Quản lý 21 chuyên đề ngữ pháp", "Nội dung bài học, ẩn/hiện, bài tập của từng chuyên đề."],
  ["chuyen-de-mo-rong", "3. Quản lý chuyên đề mở rộng", "Thêm, sửa, ẩn, xóa, bài tập."],
  ["ly-thuyet-hsa", "4. Quản lý lý thuyết HSA", "Các bài trong 4 chuyên mục HSA."],
  ["bai-tap-thpt", "5. Quản lý bài tập THPT", "Câu hỏi luyện tập THPT."],
  ["bai-tap-hsa", "6. Quản lý bài tập HSA", "Câu hỏi luyện tập HSA."],
  ["de-thi", "7. Quản lý đề thi", "Đề THPT và HSA: thời gian, thang điểm, câu hỏi."],
  ["tep-tai-len", "8. Tải file và quản lý file tải lên", "Nhập dữ liệu từ PDF, DOCX, XLSX, CSV, TXT."],
  ["nguoi-dung", "9. Quản lý người dùng", "Danh sách tài khoản, phân quyền Admin."],
  ["lich-su-nhap", "10. Lịch sử nhập dữ liệu", "Ai nhập, khi nào, bao nhiêu bản ghi."],
  ["sao-luu", "11. Sao lưu và khôi phục", "Tải bản sao lưu, khôi phục nội dung."],
];

function Section() {
  const { key } = useParams();
  const s = SECTIONS.find((x) => x[0] === key);
  if (!s) return <Navigate to="/admin" replace />;
  const body = key === "tu-vung" ? <VocabManager /> : key === "chuyen-de-chinh" || key === "chuyen-de-mo-rong" || key === "ly-thuyet-hsa" ? <GrammarManager section={key} /> :
    key === "bai-tap-thpt" ? <QuestionManager scope={{ module: "thpt" }} /> : key === "bai-tap-hsa" ? <QuestionManager scope={{ module: "hsa" }} /> :
    key === "de-thi" ? <ExamManager /> : key === "tep-tai-len" ? <FilesSection /> : key === "nguoi-dung" ? <UsersManager /> : key === "lich-su-nhap" ? <ImportHistory /> : <BackupRestore />;
  return (<div className="space-y-4"><Link to="/admin" className="text-sm text-brand">← Quản trị</Link><h2 className="text-xl font-bold">{s[1].replace(/^\d+\.\s*/, "")}</h2>{body}</div>);
}

export default function AdminRoutes() {
  return (
    <Routes>
      <Route index element={
        <div className="space-y-3">
          <p className="text-sm text-muted">Chỉ tài khoản Admin truy cập được. Mọi thay đổi nội dung có hiệu lực ngay, không cần sửa mã nguồn hay triển khai lại.</p>
          {SECTIONS.map(([k, t, d]) => <Link key={k} to={k} className="card block hover:bg-line/30"><div className="font-semibold">{t}</div><div className="text-sm text-muted">{d}</div></Link>)}
        </div>} />
      <Route path=":key" element={<Section />} />
    </Routes>
  );
}
