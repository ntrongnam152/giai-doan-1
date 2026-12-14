import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import Modal from "../../components/Modal";
import FieldsForm from "../../components/FieldsForm";
import { vocabRow } from "../../lib/import/commit";
import { KIND_LIST, normalizeRec, POS_LIST, splitList, VOCAB_FIELDS, type FieldDef } from "../../lib/import/model";
import { KIND_VI, LEVEL_VI } from "../../lib/grammar";

const PAGE = 25;
const nul = (s: string) => (s.trim() ? s.trim() : null);
const clean = (s: string) => s.replace(/[,()%*]/g, " ").trim();

function Pager({ page, total, setPage }: { page: number; total: number; setPage: (n: number) => void }) {
  const last = Math.max(0, Math.ceil(total / PAGE) - 1);
  return (
    <div className="flex items-center justify-between text-sm">
      <button className="btn-ghost min-h-[36px] px-3" disabled={page === 0} onClick={() => setPage(page - 1)}>Trước</button>
      <span className="text-muted">Trang {page + 1}/{last + 1} • {total.toLocaleString("vi-VN")} mục</span>
      <button className="btn-ghost min-h-[36px] px-3" disabled={page >= last} onClick={() => setPage(page + 1)}>Sau</button>
    </div>
  );
}

// ================= TỪ VỰNG =================
type VRow = Record<string, unknown> & { id: string; word: string; meaning_vi: string; level: string; pos: string | null; is_hidden: boolean; topic_id: string | null };
export function VocabManager() {
  const [q, setQ] = useState(""); const [level, setLevel] = useState(""); const [page, setPage] = useState(0);
  const [rows, setRows] = useState<VRow[]>([]); const [total, setTotal] = useState(0);
  const [topics, setTopics] = useState<{ id: string; slug: string }[]>([]);
  const [edit, setEdit] = useState<{ id?: string; f: Record<string, string> } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(async () => {
    let qb = supabase.from("vocabulary").select("*", { count: "exact" }).order("word").range(page * PAGE, page * PAGE + PAGE - 1);
    if (level) qb = qb.eq("level", level);
    const s = clean(q); if (s) qb = qb.or(`word.ilike.%${s}%,meaning_vi.ilike.%${s}%`);
    const { data, count } = await qb; setRows((data as VRow[]) ?? []); setTotal(count ?? 0);
  }, [q, level, page]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => { supabase.from("vocabulary_topics").select("id,slug").then(({ data }) => setTopics((data as typeof topics) ?? [])); }, []);

  const open = (r?: VRow) => {
    const slug = topics.find((t) => t.id === r?.topic_id)?.slug ?? "";
    const j = (k: string) => ((r?.[k] as string[] | undefined) ?? []).join("; ");
    setEdit({ id: r?.id, f: r ? { word: r.word, ipa: (r.ipa as string) ?? "", audio_url: (r.audio_url as string) ?? "", pos: r.pos ?? "", meaning_vi: r.meaning_vi, definition_en: (r.definition_en as string) ?? "",
      example_en: (r.example_en as string) ?? "", example_vi: (r.example_vi as string) ?? "", synonyms: j("synonyms"), antonyms: j("antonyms"), collocations: j("collocations"), phrasal_verbs: j("phrasal_verbs"),
      level: r.level, topic_slug: slug, importance: String(r.importance ?? 2) } : { level: "B1", importance: "2" } });
  };
  async function save() {
    if (!edit) return;
    const f = normalizeRec("vocab", edit.f);
    if (!f.word || !f.meaning_vi || !["A2", "B1", "B2", "C1"].includes(f.level)) { setMsg("Cần nhập từ, nghĩa và cấp độ hợp lệ."); return; }
    const row = vocabRow(f, Object.fromEntries(topics.map((t) => [t.slug, t.id])));
    const { error } = edit.id ? await supabase.from("vocabulary").update(row).eq("id", edit.id) : await supabase.from("vocabulary").insert(row);
    if (error) setMsg(error.message.includes("duplicate") ? "Từ này (cùng từ loại) đã có trong kho." : error.message); else { setEdit(null); setMsg(null); load(); }
  }
  async function hide(r: VRow) { await supabase.from("vocabulary").update({ is_hidden: !r.is_hidden }).eq("id", r.id); load(); }
  async function del(r: VRow) {
    if (!confirm(`Xóa từ “${r.word}”?\nDữ liệu học của người dùng gắn với từ này (yêu thích, tiến độ, thẻ ôn) cũng sẽ bị xóa. Nên ẩn thay vì xóa.`)) return;
    await supabase.from("vocabulary").delete().eq("id", r.id); load();
  }
  const selects = { level: ["A2", "B1", "B2", "C1"], importance: ["1", "2", "3"], pos: ["", ...POS_LIST], topic_slug: ["", ...topics.map((t) => t.slug)] };
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input className="input" placeholder="Tìm từ hoặc nghĩa" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        <select className="input w-28 shrink-0" value={level} onChange={(e) => { setLevel(e.target.value); setPage(0); }} aria-label="Cấp độ"><option value="">Mọi cấp</option>{["A2", "B1", "B2", "C1"].map((l) => <option key={l}>{l}</option>)}</select>
      </div>
      <button className="btn-primary w-full" onClick={() => open()}>Thêm từ mới</button>
      {rows.length === 0 && <div className="card text-sm text-muted">Không có từ nào.</div>}
      <ul className="space-y-2">{rows.map((r) => (
        <li key={r.id} className="card flex items-center gap-2 p-3 text-sm">
          <div className="min-w-0 flex-1"><div className="truncate"><b>{r.word}</b> <span className="text-muted">{r.pos} • {r.level}</span>{r.is_hidden && <span className="ml-2 rounded bg-line px-1.5 text-xs text-muted">Đang ẩn</span>}</div><div className="truncate text-muted">{r.meaning_vi}</div></div>
          <button className="text-brand underline" onClick={() => open(r)}>Sửa</button>
          <button className="text-muted underline" onClick={() => hide(r)}>{r.is_hidden ? "Hiện" : "Ẩn"}</button>
          <button className="text-red-600 underline" onClick={() => del(r)}>Xóa</button>
        </li>))}</ul>
      <Pager page={page} total={total} setPage={setPage} />
      {edit && (
        <Modal title={edit.id ? "Sửa từ vựng" : "Thêm từ vựng"} onClose={() => { setEdit(null); setMsg(null); }}>
          <FieldsForm fields={VOCAB_FIELDS} values={edit.f} onChange={(k, v) => setEdit({ ...edit, f: { ...edit.f, [k]: v } })} selects={selects} />
          <p className="text-xs text-muted">Danh sách (đồng nghĩa, trái nghĩa, collocations, phrasal verbs) cách nhau bằng dấu chấm phẩy.</p>
          {msg && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{msg}</p>}
          <div className="flex gap-2"><button className="btn-primary flex-1" onClick={save}>Lưu</button><button className="btn-ghost flex-1" onClick={() => { setEdit(null); setMsg(null); }}>Hủy</button></div>
        </Modal>)}
    </div>
  );
}
void splitList;

// ================= CÂU HỎI =================
type Opt = { id?: string; label: string; body: string; is_correct: boolean };
type QRow = { id: string; module: string; kind: string; difficulty: string; stem: string; answer_text: string | null; explanation_vi: string | null; has_official_answer: boolean; is_hidden: boolean; exam_position: number | null; question_options: Opt[] };
export type QScope = { module: "thpt" | "hsa" | "grammar"; examId?: string; grammarTopicId?: string; extTopicId?: string };

export function QuestionManager({ scope }: { scope: QScope }) {
  const [q, setQ] = useState(""); const [kind, setKind] = useState(""); const [diff, setDiff] = useState(""); const [page, setPage] = useState(0);
  const [rows, setRows] = useState<QRow[]>([]); const [total, setTotal] = useState(0);
  const [edit, setEdit] = useState<{ row?: QRow } | null>(null);
  const load = useCallback(async () => {
    let qb = supabase.from("questions").select("*, question_options(*)", { count: "exact" }).eq("module", scope.module).range(page * PAGE, page * PAGE + PAGE - 1);
    qb = scope.examId ? qb.eq("exam_id", scope.examId).order("exam_position") : scope.grammarTopicId ? qb.eq("grammar_topic_id", scope.grammarTopicId).order("created_at") :
      scope.extTopicId ? qb.eq("extended_topic_id", scope.extTopicId).order("created_at") : qb.is("exam_id", null).is("grammar_topic_id", null).order("created_at", { ascending: false });
    if (kind) qb = qb.eq("kind", kind); if (diff) qb = qb.eq("difficulty", diff);
    const s = clean(q); if (s) qb = qb.ilike("stem", `%${s}%`);
    const { data, count } = await qb; setRows((data as QRow[]) ?? []); setTotal(count ?? 0);
  }, [scope, q, kind, diff, page]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  async function hide(r: QRow) { await supabase.from("questions").update({ is_hidden: !r.is_hidden }).eq("id", r.id); load(); }
  async function del(r: QRow) {
    if (!confirm("Xóa câu hỏi này?\nLịch sử làm câu này của người dùng cũng bị xóa. Nên ẩn thay vì xóa.")) return;
    await supabase.from("questions").delete().eq("id", r.id); load();
  }
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <input className="input col-span-2" placeholder="Tìm trong nội dung câu hỏi" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        <select className="input" value={kind} onChange={(e) => { setKind(e.target.value); setPage(0); }} aria-label="Dạng"><option value="">Mọi dạng</option>{KIND_LIST.map((k) => <option key={k} value={k}>{KIND_VI[k] ?? k}</option>)}</select>
        <select className="input" value={diff} onChange={(e) => { setDiff(e.target.value); setPage(0); }} aria-label="Mức độ"><option value="">Mọi mức</option>{Object.entries(LEVEL_VI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>
      <button className="btn-primary w-full" onClick={() => setEdit({})}>Thêm câu hỏi</button>
      {rows.length === 0 && <div className="card text-sm text-muted">Chưa có câu hỏi nào. Nhập bằng file ở mục “Tải file”.</div>}
      <ul className="space-y-2">{rows.map((r) => (
        <li key={r.id} className="card p-3 text-sm">
          <div className="line-clamp-2">{r.exam_position ? `${r.exam_position}. ` : ""}{r.stem}</div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>{KIND_VI[r.kind] ?? r.kind}</span><span>{LEVEL_VI[r.difficulty]}</span>
            {!r.has_official_answer && <span className="text-flame">Thiếu đáp án</span>}{!r.explanation_vi && <span>Chưa có lời giải</span>}{r.is_hidden && <span>Đang ẩn</span>}
            <span className="ml-auto flex gap-3 text-sm"><button className="text-brand underline" onClick={() => setEdit({ row: r })}>Sửa</button>
              <button className="underline" onClick={() => hide(r)}>{r.is_hidden ? "Hiện" : "Ẩn"}</button><button className="text-red-600 underline" onClick={() => del(r)}>Xóa</button></span>
          </div></li>))}</ul>
      <Pager page={page} total={total} setPage={setPage} />
      {edit && <QEditor scope={scope} row={edit.row} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}

function QEditor({ scope, row, onClose, onSaved }: { scope: QScope; row?: QRow; onClose: () => void; onSaved: () => void }) {
  const [stem, setStem] = useState(row?.stem ?? ""); const [kind, setKind] = useState(row?.kind ?? "mcq"); const [diff, setDiff] = useState(row?.difficulty ?? "basic");
  const [exp, setExp] = useState(row?.explanation_vi ?? ""); const [ans, setAns] = useState(row?.answer_text ?? "");
  const [opts, setOpts] = useState<Opt[]>([...(row?.question_options ?? [])].sort((a, b) => a.label.localeCompare(b.label)).concat(row ? [] : [{ label: "A", body: "", is_correct: false }, { label: "B", body: "", is_correct: false }, { label: "C", body: "", is_correct: false }, { label: "D", body: "", is_correct: false }]));
  const [msg, setMsg] = useState<string | null>(null);
  async function save() {
    if (!stem.trim()) { setMsg("Cần nhập nội dung câu hỏi."); return; }
    const kept = opts.filter((o) => o.body.trim()), hasOpts = kept.length >= 2;
    if (kept.length === 1) { setMsg("Cần ít nhất 2 phương án, hoặc để trống tất cả."); return; }
    const ok = hasOpts ? kept.some((o) => o.is_correct) : !!ans.trim();
    const payload = { stem: stem.trim(), kind, difficulty: diff, explanation_vi: nul(exp), answer_text: hasOpts ? null : nul(ans), has_official_answer: ok };
    let id = row?.id;
    if (id) { const { error } = await supabase.from("questions").update(payload).eq("id", id); if (error) { setMsg(error.message); return; } }
    else {
      const { data, error } = await supabase.from("questions").insert({ ...payload, module: scope.module, exam_id: scope.examId ?? null, grammar_topic_id: scope.grammarTopicId ?? null, extended_topic_id: scope.extTopicId ?? null }).select("id").single();
      if (error || !data) { setMsg(error?.message ?? "Không lưu được"); return; } id = data.id as string;
    }
    const keepIds = new Set(kept.map((o) => o.id).filter(Boolean));
    for (const o of row?.question_options ?? []) if (o.id && !keepIds.has(o.id)) await supabase.from("question_options").delete().eq("id", o.id);
    for (const [i, o] of kept.entries()) {
      const p = { label: "ABCDEF"[i], body: o.body.trim(), is_correct: o.is_correct };
      if (o.id) await supabase.from("question_options").update(p).eq("id", o.id); else await supabase.from("question_options").insert({ ...p, question_id: id });
    }
    onSaved();
  }
  return (
    <Modal title={row ? "Sửa câu hỏi" : "Thêm câu hỏi"} onClose={onClose}>
      <label className="block text-sm">Nội dung câu hỏi<textarea className="input mt-1 min-h-[80px] py-2" value={stem} onChange={(e) => setStem(e.target.value)} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm">Dạng<select className="input mt-1" value={kind} onChange={(e) => setKind(e.target.value)}>{KIND_LIST.map((k) => <option key={k} value={k}>{KIND_VI[k] ?? k}</option>)}</select></label>
        <label className="text-sm">Mức độ<select className="input mt-1" value={diff} onChange={(e) => setDiff(e.target.value)}>{Object.entries(LEVEL_VI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <div className="space-y-2"><div className="text-sm font-medium">Phương án (chọn tròn = đáp án đúng; để trống tất cả nếu là câu điền từ hoặc viết lại)</div>
        {opts.map((o, i) => (
          <div key={i} className="flex items-center gap-2"><input type="radio" name="correct" checked={o.is_correct} onChange={() => setOpts(opts.map((x, k) => ({ ...x, is_correct: k === i })))} aria-label={`Đáp án đúng ${"ABCDEF"[i]}`} />
            <span className="w-5 text-sm font-semibold">{"ABCDEF"[i]}</span><input className="input" value={o.body} onChange={(e) => setOpts(opts.map((x, k) => (k === i ? { ...x, body: e.target.value } : x)))} /></div>))}
        {opts.length < 6 && <button className="text-sm text-brand underline" onClick={() => setOpts([...opts, { label: "", body: "", is_correct: false }])}>Thêm phương án</button>}
      </div>
      <label className="block text-sm">Đáp án dạng văn bản (điền từ, viết lại; nhiều cách viết cách nhau bằng |)<textarea className="input mt-1 min-h-[56px] py-2" value={ans} onChange={(e) => setAns(e.target.value)} /></label>
      <label className="block text-sm">Lời giải (tiếng Việt)<textarea className="input mt-1 min-h-[80px] py-2" value={exp} onChange={(e) => setExp(e.target.value)} /></label>
      {msg && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{msg}</p>}
      <div className="flex gap-2"><button className="btn-primary flex-1" onClick={save}>Lưu</button><button className="btn-ghost flex-1" onClick={onClose}>Hủy</button></div>
    </Modal>
  );
}

// ================= ĐỀ THI =================
type Exam = { id: string; exam_type: "thpt" | "hsa"; mode: string; title: string; year: number | null; duration_minutes: number | null; max_score: number | null; config: unknown; is_hidden: boolean; questions: { count: number }[] };
export function ExamManager() {
  const [rows, setRows] = useState<Exam[]>([]); const [edit, setEdit] = useState<Exam | null>(null); const [f, setF] = useState<Record<string, string>>({});
  const [qs, setQs] = useState<Exam | null>(null); const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(async () => { const { data } = await supabase.from("mock_exams").select("*, questions(count)").order("created_at", { ascending: false }); setRows((data as Exam[]) ?? []); }, []);
  useEffect(() => { load(); }, [load]);
  const open = (e: Exam) => { setEdit(e); setMsg(null); setF({ title: e.title, mode: e.mode, year: e.year?.toString() ?? "", duration: e.duration_minutes?.toString() ?? "", maxScore: e.max_score?.toString() ?? "", config: JSON.stringify(e.config ?? {}, null, 1) }); };
  async function save() {
    if (!edit) return; let config: unknown = {};
    try { config = f.config.trim() ? JSON.parse(f.config) : {}; } catch { setMsg("Cấu hình JSON không hợp lệ."); return; }
    const { error } = await supabase.from("mock_exams").update({ title: f.title.trim() || edit.title, mode: f.mode, year: f.year ? Number(f.year) : null, duration_minutes: f.duration ? Number(f.duration) : null, max_score: f.maxScore ? Number(f.maxScore) : null, config }).eq("id", edit.id);
    if (error) setMsg(error.message); else { setEdit(null); load(); }
  }
  async function hide(e: Exam) { await supabase.from("mock_exams").update({ is_hidden: !e.is_hidden }).eq("id", e.id); load(); }
  async function del(e: Exam) {
    if (!confirm(`Xóa đề “${e.title}” cùng toàn bộ câu hỏi của đề?\nKết quả làm bài của người dùng vẫn giữ nhưng không còn liên kết với đề. Nên ẩn thay vì xóa.`)) return;
    await supabase.from("mock_exams").delete().eq("id", e.id); load();
  }
  if (qs) return (<div className="space-y-3"><button className="text-sm text-brand" onClick={() => setQs(null)}>← Danh sách đề</button><h3 className="font-semibold">{qs.title}</h3><QuestionManager scope={{ module: qs.exam_type, examId: qs.id }} /></div>);
  return (
    <div className="space-y-3">
      {rows.length === 0 && <div className="card text-sm text-muted">Chưa có đề nào. Tải file đề ở mục “Tải file”.</div>}
      <ul className="space-y-2">{rows.map((e) => (
        <li key={e.id} className="card p-3 text-sm">
          <div className="font-medium">{e.title} {e.is_hidden && <span className="rounded bg-line px-1.5 text-xs text-muted">Đang ẩn</span>}</div>
          <div className="text-xs text-muted">{e.exam_type.toUpperCase()} • {e.mode === "mock" ? "Thi thử" : "Luyện tập"} • {e.year ?? "không năm"} • {e.questions?.[0]?.count ?? 0} câu • {e.duration_minutes ? `${e.duration_minutes} phút` : "chưa cấu hình thời gian"} • {e.max_score ? `${e.max_score} điểm` : "chưa cấu hình thang điểm"}</div>
          <div className="mt-1 flex gap-4"><button className="text-brand underline" onClick={() => setQs(e)}>Câu hỏi</button><button className="text-brand underline" onClick={() => open(e)}>Sửa đề</button>
            <button className="underline" onClick={() => hide(e)}>{e.is_hidden ? "Hiện" : "Ẩn"}</button><button className="text-red-600 underline" onClick={() => del(e)}>Xóa</button></div></li>))}</ul>
      {edit && (
        <Modal title="Sửa thông tin đề" onClose={() => setEdit(null)}>
          {(["title", "year", "duration", "maxScore"] as const).map((k) => <label key={k} className="block text-sm">{({ title: "Tên đề", year: "Năm", duration: "Thời gian (phút), để trống = chưa cấu hình", maxScore: "Thang điểm tối đa, để trống = chưa cấu hình" })[k]}<input className="input mt-1" value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}
          <label className="block text-sm">Loại đề<select className="input mt-1" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}><option value="practice">Đề luyện tập</option><option value="mock">Đề thi thử</option></select></label>
          <label className="block text-sm">Cấu hình các phần (JSON)<textarea className="input mt-1 min-h-[90px] py-2 font-mono text-xs" value={f.config} onChange={(e) => setF({ ...f, config: e.target.value })} /></label>
          {msg && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{msg}</p>}
          <div className="flex gap-2"><button className="btn-primary flex-1" onClick={save}>Lưu</button><button className="btn-ghost flex-1" onClick={() => setEdit(null)}>Hủy</button></div>
        </Modal>)}
    </div>
  );
}

// ================= NGỮ PHÁP + HSA =================
export function GrammarManager({ section }: { section: "chuyen-de-chinh" | "chuyen-de-mo-rong" | "ly-thuyet-hsa" }) {
  const [rows, setRows] = useState<{ id: string; title: string; sub: string; hidden: boolean; link: string; slug?: string; has?: boolean }[]>([]);
  const [qs, setQs] = useState<{ id: string; title: string } | null>(null);
  const load = useCallback(async () => {
    if (section === "chuyen-de-chinh") {
      const [t, l] = await Promise.all([supabase.from("grammar_topics").select("*").order("position"), supabase.from("grammar_lessons").select("topic_id,theory,formulas")]);
      const has = new Set(((l.data as { topic_id: string; theory: string | null; formulas: string | null }[]) ?? []).filter((x) => x.theory || x.formulas).map((x) => x.topic_id));
      setRows(((t.data as { id: string; position: number; slug: string; name_vi: string; is_hidden: boolean }[]) ?? []).map((x) => ({ id: x.id, title: `${x.position}. ${x.name_vi}`, sub: has.has(x.id) ? "Đã có bài học" : "Chưa có nội dung bài học", hidden: x.is_hidden, link: `/ngu-phap/chinh/${x.slug}`, has: has.has(x.id) })));
    } else if (section === "chuyen-de-mo-rong") {
      const { data } = await supabase.from("extended_grammar_topics").select("id,title,category,is_hidden").order("sort_order");
      setRows(((data as { id: string; title: string; category: string | null; is_hidden: boolean }[]) ?? []).map((x) => ({ id: x.id, title: x.title, sub: x.category ?? "Chưa phân loại", hidden: x.is_hidden, link: `/ngu-phap/mo-rong/${x.id}` })));
    } else {
      const [c, l] = await Promise.all([supabase.from("hsa_categories").select("id,code,name_vi"), supabase.from("hsa_lessons").select("id,title,category_id,is_hidden").order("sort_order")]);
      const cm = Object.fromEntries(((c.data as { id: string; code: string; name_vi: string }[]) ?? []).map((x) => [x.id, `${x.code}. ${x.name_vi}`]));
      setRows(((l.data as { id: string; title: string; category_id: string; is_hidden: boolean }[]) ?? []).map((x) => ({ id: x.id, title: x.title, sub: cm[x.category_id], hidden: x.is_hidden, link: "/hsa" })));
    }
  }, [section]);
  useEffect(() => { load(); }, [load]);
  const table = section === "chuyen-de-chinh" ? "grammar_topics" : section === "chuyen-de-mo-rong" ? "extended_grammar_topics" : "hsa_lessons";
  async function hide(r: { id: string; hidden: boolean }) { await supabase.from(table).update({ is_hidden: !r.hidden }).eq("id", r.id); load(); }
  async function del(r: { id: string; title: string }) {
    if (!confirm(`Xóa “${r.title}”? Tiến độ của người dùng với mục này không còn hiển thị. Nên ẩn thay vì xóa.`)) return;
    await supabase.from(table).delete().eq("id", r.id); load();
  }
  if (qs) return (<div className="space-y-3"><button className="text-sm text-brand" onClick={() => setQs(null)}>← Quay lại</button><h3 className="font-semibold">Bài tập: {qs.title}</h3>
    <QuestionManager scope={section === "chuyen-de-chinh" ? { module: "grammar", grammarTopicId: qs.id } : { module: "grammar", extTopicId: qs.id }} /></div>);
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{section === "chuyen-de-chinh" ? "Đúng 21 chuyên đề, không thêm hoặc xóa. Có thể sửa nội dung, ẩn/hiện và quản lý bài tập." : section === "chuyen-de-mo-rong" ? "Thêm mới, sắp xếp thứ tự và soạn nội dung ở trang Ngữ pháp, tab Chuyên đề mở rộng." : "Soạn và sắp xếp bài ở trang Ôn thi HSA. Nhập hàng loạt bằng file ở mục Tải file."}</p>
      {section !== "chuyen-de-chinh" && <Link className="btn-ghost w-full" to={section === "chuyen-de-mo-rong" ? "/ngu-phap" : "/hsa"}>Mở trang quản lý đầy đủ</Link>}
      {rows.length === 0 && <div className="card text-sm text-muted">Chưa có mục nào.</div>}
      <ul className="space-y-2">{rows.map((r) => (
        <li key={r.id} className="card flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
          <div className="min-w-0 flex-1"><div className="truncate font-medium">{r.title} {r.hidden && <span className="rounded bg-line px-1.5 text-xs text-muted">Đang ẩn</span>}</div><div className="text-xs text-muted">{r.sub}</div></div>
          <Link className="text-brand underline" to={r.link}>Sửa nội dung</Link>
          {section !== "ly-thuyet-hsa" && <button className="text-brand underline" onClick={() => setQs({ id: r.id, title: r.title })}>Bài tập</button>}
          <button className="underline" onClick={() => hide(r)}>{r.hidden ? "Hiện" : "Ẩn"}</button>
          {section !== "chuyen-de-chinh" && <button className="text-red-600 underline" onClick={() => del(r)}>Xóa</button>}
        </li>))}</ul>
    </div>
  );
}
void ({} as FieldDef);
