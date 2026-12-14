import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { supabase } from "../lib/supabase";
import PracticePanel from "../components/PracticePanel";
import ExamBank from "../components/ExamBank";
import { examplesToText, parseExamples, type Example } from "../lib/grammar";

type Cat = { id: string; code: string; name_vi: string; description: string | null };
type Lesson = {
  id: string; category_id: string; title: string; sort_order: number; is_hidden: boolean;
  explanation: string | null; application: string | null; notes: string | null; common_errors: string | null; tips: string | null; examples: Example[];
};
const FIELDS: [keyof Lesson, string][] = [
  ["explanation", "Giải thích"], ["application", "Cách áp dụng"], ["notes", "Lưu ý"], ["common_errors", "Lỗi thường gặp"], ["tips", "Mẹo làm bài"],
];

export default function Hsa() {
  const [tab, setTab] = useState<"lt" | "bt" | "dt">("lt");
  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-lg border border-line bg-surface p-1 text-sm font-medium">
        {([["lt", "Ôn lý thuyết"], ["bt", "Bài tập ứng dụng"], ["dt", "Đề thi HSA"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`min-h-[40px] flex-1 rounded-md text-xs sm:text-sm ${tab === k ? "bg-brand text-brand-ink" : "text-muted"}`}>{l}</button>
        ))}
      </div>
      {tab === "lt" && <Theory />}
      {tab === "bt" && <PracticePanel module="hsa" allKindsLabel="Mọi dạng bài"
        emptyText="Chưa có bài tập HSA nào. Admin nhập câu hỏi bằng file ở trang Admin (Giai đoạn 8)." />}
      {tab === "dt" && <ExamBank module="hsa"
        emptyText="Chưa có đề HSA nào. Đề HSA không được tạo tự động: Admin tải file đề (PDF, DOCX, XLSX, CSV) ở trang Admin (Giai đoạn 8), kiểm tra bản xem trước rồi xác nhận để đưa vào ngân hàng đề." />}
    </div>
  );
}

function Theory() {
  const { isAdmin } = useAuth();
  const [cats, setCats] = useState<Cat[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [cat, setCat] = useState<Cat | null>(null);
  const [cur, setCur] = useState<Lesson | null>(null);
  const [edit, setEdit] = useState<Lesson | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [c, l, p] = await Promise.all([
      supabase.from("hsa_categories").select("*").order("sort_order"),
      supabase.from("hsa_lessons").select("*").order("sort_order").order("created_at"),
      supabase.from("user_progress").select("item_id").eq("item_type", "hsa_lesson").eq("status", "learned"),
    ]);
    if (c.error || l.error) { setErr("Không tải được dữ liệu. Kiểm tra đã chạy file 006_hsa.sql chưa."); return; }
    setCats((c.data as Cat[]) ?? []); setLessons((l.data as Lesson[]) ?? []);
    setDone(Object.fromEntries(((p.data as { item_id: string }[]) ?? []).map((r) => [r.item_id, true])));
    setCur((x) => (x ? ((l.data as Lesson[]) ?? []).find((y) => y.id === x.id) ?? null : null));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function toggleDone(l: Lesson) {
    if (done[l.id]) await supabase.from("user_progress").delete().eq("item_type", "hsa_lesson").eq("item_id", l.id);
    else {
      await supabase.from("user_progress").upsert({ item_type: "hsa_lesson", item_id: l.id, status: "learned", updated_at: new Date().toISOString() });
      await supabase.rpc("log_activity", { p_activity: "hsa_lesson", p_ref: l.id });
    }
    load();
  }
  async function add() {
    if (!cat) return;
    const max = Math.max(0, ...lessons.filter((l) => l.category_id === cat.id).map((l) => l.sort_order));
    const { data } = await supabase.from("hsa_lessons").insert({ category_id: cat.id, title: "Bài mới", sort_order: max + 1, is_hidden: true }).select("*").single();
    await load();
    if (data) setEdit(data as Lesson);
  }
  async function hide(l: Lesson) { await supabase.from("hsa_lessons").update({ is_hidden: !l.is_hidden }).eq("id", l.id); load(); }
  async function del(l: Lesson) {
    if (!confirm(`Xóa bài "${l.title}"? Tiến độ học của người dùng với bài này sẽ không còn hiển thị.`)) return;
    await supabase.from("hsa_lessons").delete().eq("id", l.id); setCur(null); load();
  }
  async function move(l: Lesson, dir: -1 | 1) {
    const list = lessons.filter((x) => x.category_id === l.category_id);
    const o = list[list.findIndex((x) => x.id === l.id) + dir];
    if (!o) return;
    await Promise.all([
      supabase.from("hsa_lessons").update({ sort_order: o.sort_order }).eq("id", l.id),
      supabase.from("hsa_lessons").update({ sort_order: l.sort_order }).eq("id", o.id),
    ]);
    load();
  }

  if (err) return <p role="alert" className="text-sm text-red-600 dark:text-red-400">{err}</p>;

  if (cur) {
    const hasAny = FIELDS.some(([k]) => cur[k]) || cur.examples.length > 0;
    return (
      <div className="space-y-3">
        <button className="text-sm text-brand" onClick={() => setCur(null)}>← {cat?.name_vi}</button>
        <h2 className="text-xl font-bold">{cur.title}</h2>
        {isAdmin && <button className="btn-ghost w-full" onClick={() => setEdit(cur)}>Chỉnh sửa bài</button>}
        {!hasAny && <div className="card text-sm text-muted">Bài này chưa có nội dung.</div>}
        {FIELDS.map(([k, label]) => cur[k] && <section key={k} className="card"><h3 className="mb-1 font-semibold">{label}</h3><div className="whitespace-pre-wrap text-sm leading-relaxed">{cur[k] as string}</div></section>)}
        {cur.examples.length > 0 && (
          <section className="card"><h3 className="mb-2 font-semibold">Ví dụ minh họa</h3>
            <ul className="space-y-2 text-sm">{cur.examples.map((e, i) => <li key={i}><div>{e.en}</div><div className="text-muted">{e.vi}</div></li>)}</ul></section>
        )}
        {hasAny && <button className={done[cur.id] ? "btn-ghost w-full" : "btn-primary w-full"} onClick={() => toggleDone(cur)}>{done[cur.id] ? "Bỏ đánh dấu đã học" : "Đánh dấu đã học"}</button>}
        {edit && <Editor lesson={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      </div>
    );
  }

  if (cat) {
    const list = lessons.filter((l) => l.category_id === cat.id);
    return (
      <div className="space-y-3">
        <button className="text-sm text-brand" onClick={() => setCat(null)}>← Các chuyên mục</button>
        <h2 className="text-xl font-bold">{cat.code}. {cat.name_vi}</h2>
        {isAdmin && <button className="btn-primary w-full" onClick={add}><Plus className="h-4 w-4" />Thêm bài mới</button>}
        {list.length === 0 && <div className="card text-sm text-muted">Chuyên mục này chưa có bài lý thuyết.</div>}
        <ul className="space-y-2">
          {list.map((l) => (
            <li key={l.id} className="card flex items-center gap-1 p-3">
              <button className="min-w-0 flex-1 text-left" onClick={() => setCur(l)}>
                <div className="flex items-center gap-2"><span className="font-medium">{l.title}</span>
                  {l.is_hidden && <span className="rounded bg-line px-1.5 text-xs text-muted">Đang ẩn</span>}</div>
                {done[l.id] && <div className="text-xs text-brand">Đã học</div>}
              </button>
              {isAdmin && (<>
                <button className="p-2 text-muted" onClick={() => move(l, -1)} aria-label="Lên"><ArrowUp className="h-4 w-4" /></button>
                <button className="p-2 text-muted" onClick={() => move(l, 1)} aria-label="Xuống"><ArrowDown className="h-4 w-4" /></button>
                <button className="p-2 text-muted" onClick={() => hide(l)} aria-label={l.is_hidden ? "Hiện" : "Ẩn"}>{l.is_hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</button>
                <button className="p-2 text-muted hover:text-red-600" onClick={() => del(l)} aria-label="Xóa"><Trash2 className="h-4 w-4" /></button>
              </>)}
            </li>
          ))}
        </ul>
        {edit && <Editor lesson={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="card text-sm text-muted">
        HSA dùng chung kho từ vựng, 21 chuyên đề ngữ pháp và flashcard (không tạo lại). Tại đây chỉ có 4 chuyên mục riêng của HSA.
        <div className="mt-2 flex flex-wrap gap-3"><Link className="text-brand underline" to="/tu-vung">Từ vựng</Link><Link className="text-brand underline" to="/ngu-phap">Ngữ pháp</Link><Link className="text-brand underline" to="/on-tap">Flashcard</Link></div>
      </div>
      {cats.map((c) => (
        <button key={c.id} onClick={() => setCat(c)} className="card block w-full text-left hover:bg-line/30">
          <div className="flex items-baseline gap-2"><span className="font-bold text-brand">{c.code}</span><span className="font-semibold">{c.name_vi}</span>
            <span className="ml-auto text-xs text-muted">{lessons.filter((l) => l.category_id === c.id).length} bài</span></div>
          {c.description && <div className="mt-1 text-sm text-muted">{c.description}</div>}
        </button>
      ))}
    </div>
  );
}

function Editor({ lesson, onClose, onSaved }: { lesson: Lesson; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(lesson.title);
  const [f, setF] = useState<Record<string, string>>(Object.fromEntries(FIELDS.map(([k]) => [k, (lesson[k] as string | null) ?? ""])));
  const [ex, setEx] = useState(examplesToText(lesson.examples));
  const [msg, setMsg] = useState<string | null>(null);
  async function save() {
    const body = { title: title.trim() || "Bài học", ...Object.fromEntries(FIELDS.map(([k]) => [k, f[k].trim() || null])), examples: parseExamples(ex), updated_at: new Date().toISOString() };
    const { error } = await supabase.from("hsa_lessons").update(body).eq("id", lesson.id);
    if (error) setMsg("Chưa lưu được: " + error.message); else onSaved();
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center" role="dialog" aria-modal="true">
      <div className="max-h-[92%] w-full max-w-2xl space-y-3 overflow-y-auto rounded-t-2xl bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] md:rounded-2xl">
        <h3 className="text-lg font-semibold">Chỉnh sửa bài lý thuyết</h3>
        <label className="block text-sm">Tiêu đề<input className="input mt-1" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        {FIELDS.map(([k, label]) => (
          <label key={k} className="block text-sm">{label}<textarea className="input mt-1 min-h-[96px] py-2" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
        ))}
        <label className="block text-sm">Ví dụ (mỗi dòng: câu tiếng Anh | nghĩa tiếng Việt)
          <textarea className="input mt-1 min-h-[110px] py-2" value={ex} onChange={(e) => setEx(e.target.value)} /></label>
        {msg && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{msg}</p>}
        <div className="flex gap-2"><button className="btn-primary flex-1" onClick={save}>Lưu</button><button className="btn-ghost flex-1" onClick={onClose}>Hủy</button></div>
      </div>
    </div>
  );
}
