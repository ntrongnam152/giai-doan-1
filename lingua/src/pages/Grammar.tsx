import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { supabase } from "../lib/supabase";
import QuizRunner from "../components/QuizRunner";
import {
  EMPTY_LESSON, examplesToText, FIELDS, KIND_VI, LEVEL_VI, parseExamples, pct, shuffle,
  type Lesson, type Progress, type Q,
} from "../lib/grammar";

type MainTopic = { id: string; position: number; slug: string; name_vi: string; is_hidden: boolean };
type ExtTopic = Lesson & { id: string; title: string; category: string | null; sort_order: number; is_hidden: boolean };

export default function Grammar() {
  return (
    <Routes>
      <Route index element={<Home />} />
      <Route path="chinh/:key" element={<Topic scope="main" />} />
      <Route path="mo-rong/:key" element={<Topic scope="ext" />} />
    </Routes>
  );
}

function Bar({ value }: { value: number }) {
  return <div className="h-1.5 w-full overflow-hidden rounded-full bg-line"><div className="h-full bg-brand" style={{ width: `${value}%` }} /></div>;
}

function Home() {
  const { isAdmin } = useAuth();
  const nav = useNavigate();
  const [tab, setTab] = useState<"main" | "ext">("main");
  const [main, setMain] = useState<MainTopic[]>([]);
  const [ext, setExt] = useState<ExtTopic[]>([]);
  const [hasLesson, setHasLesson] = useState<Record<string, boolean>>({});
  const [prog, setProg] = useState<Record<string, Progress>>({});
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [m, e, l, p] = await Promise.all([
      supabase.from("grammar_topics").select("*").order("position"),
      supabase.from("extended_grammar_topics").select("*").order("sort_order").order("created_at"),
      supabase.from("grammar_lessons").select("topic_id,theory,formulas"),
      supabase.rpc("grammar_progress"),
    ]);
    if (m.error || e.error) { setErr("Không tải được dữ liệu. Kiểm tra đã chạy 002 và 003 chưa."); return; }
    setMain((m.data as MainTopic[]) ?? []); setExt((e.data as ExtTopic[]) ?? []);
    setHasLesson(Object.fromEntries((l.data ?? []).map((r: { topic_id: string; theory: string | null; formulas: string | null }) => [r.topic_id, !!(r.theory || r.formulas)])));
    setProg(Object.fromEntries(((p.data as Progress[]) ?? []).map((r) => [r.topic_id, r])));
  }, []);
  useEffect(() => { load(); }, [load]);

  const cats = useMemo(() => [...new Set(ext.map((x) => x.category).filter(Boolean))] as string[], [ext]);
  const extShown = ext.filter((x) => (!q || x.title.toLowerCase().includes(q.toLowerCase())) && (!cat || x.category === cat));

  async function addExt() {
    const { data, error } = await supabase.from("extended_grammar_topics").insert({ title: "Chuyên đề mới", sort_order: (ext.at(-1)?.sort_order ?? 0) + 1, is_hidden: true }).select("id").single();
    if (!error && data) nav(`/ngu-phap/mo-rong/${data.id}`);
  }
  async function toggleHide(x: ExtTopic) { await supabase.from("extended_grammar_topics").update({ is_hidden: !x.is_hidden }).eq("id", x.id); load(); }
  async function move(x: ExtTopic, dir: -1 | 1) {
    const i = ext.findIndex((y) => y.id === x.id), o = ext[i + dir];
    if (!o) return;
    await Promise.all([
      supabase.from("extended_grammar_topics").update({ sort_order: o.sort_order }).eq("id", x.id),
      supabase.from("extended_grammar_topics").update({ sort_order: x.sort_order }).eq("id", o.id),
    ]);
    load();
  }
  async function del(x: ExtTopic) {
    if (!confirm(`Xóa chuyên đề "${x.title}"? Bài tập gắn với chuyên đề sẽ không còn thuộc chuyên đề nào. Tiến độ của người học không bị xóa.`)) return;
    await supabase.from("extended_grammar_topics").delete().eq("id", x.id); load();
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-lg border border-line bg-surface p-1 text-sm font-medium">
        <button onClick={() => setTab("main")} className={`min-h-[40px] flex-1 rounded-md ${tab === "main" ? "bg-brand text-brand-ink" : "text-muted"}`}>21 chuyên đề chính</button>
        <button onClick={() => setTab("ext")} className={`min-h-[40px] flex-1 rounded-md ${tab === "ext" ? "bg-brand text-brand-ink" : "text-muted"}`}>Chuyên đề mở rộng</button>
      </div>
      {err && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{err}</p>}

      {tab === "main" && (
        <ul className="space-y-2">
          {main.map((t) => (
            <li key={t.id}>
              <Link to={`chinh/${t.slug}`} className="card block p-3 hover:bg-line/30">
                <div className="flex items-baseline gap-2">
                  <span className="w-6 shrink-0 text-sm text-muted">{t.position}</span>
                  <span className="min-w-0 flex-1 font-medium">{t.name_vi}</span>
                  <span className="text-sm text-muted">{pct(prog[t.id])}%</span>
                </div>
                <div className="mt-2 pl-8"><Bar value={pct(prog[t.id])} /></div>
                {!hasLesson[t.id] && <div className="mt-1 pl-8 text-xs text-muted">Chưa có nội dung bài học</div>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {tab === "ext" && (
        <>
          <div className="flex gap-2">
            <input className="input" placeholder="Tìm chuyên đề" value={q} onChange={(e) => setQ(e.target.value)} />
            {cats.length > 0 && (
              <select className="input w-40 shrink-0" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Phân loại">
                <option value="">Mọi loại</option>{cats.map((c) => <option key={c}>{c}</option>)}
              </select>
            )}
          </div>
          {isAdmin && <button className="btn-primary w-full" onClick={addExt}><Plus className="h-4 w-4" />Thêm chuyên đề mới</button>}
          {extShown.length === 0 && (
            <div className="card text-sm text-muted">
              {ext.length === 0 ? "Chưa có chuyên đề mở rộng nào." + (isAdmin ? " Bấm “Thêm chuyên đề mới” để tạo." : "") : "Không có chuyên đề nào khớp."}
            </div>
          )}
          <ul className="space-y-2">
            {extShown.map((x) => (
              <li key={x.id} className="card flex items-center gap-1 p-3">
                <Link to={`mo-rong/${x.id}`} className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{x.title}</span>
                    {x.is_hidden && <span className="rounded bg-line px-1.5 text-xs text-muted">Đang ẩn</span>}
                  </div>
                  <div className="text-xs text-muted">{x.category ?? "Chưa phân loại"} • {pct(prog[x.id])}%</div>
                </Link>
                {isAdmin && (<>
                  <button className="p-2 text-muted" onClick={() => move(x, -1)} aria-label="Lên"><ArrowUp className="h-4 w-4" /></button>
                  <button className="p-2 text-muted" onClick={() => move(x, 1)} aria-label="Xuống"><ArrowDown className="h-4 w-4" /></button>
                  <button className="p-2 text-muted" onClick={() => toggleHide(x)} aria-label={x.is_hidden ? "Hiện" : "Ẩn"}>{x.is_hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</button>
                  <button className="p-2 text-muted hover:text-red-600" onClick={() => del(x)} aria-label="Xóa"><Trash2 className="h-4 w-4" /></button>
                </>)}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Topic({ scope }: { scope: "main" | "ext" }) {
  const { key } = useParams();
  const { isAdmin } = useAuth();
  const [title, setTitle] = useState("");
  const [topicId, setTopicId] = useState<string | null>(null);
  const [lesson, setLesson] = useState<Lesson>(EMPTY_LESSON);
  const [category, setCategory] = useState<string | null>(null);
  const [tab, setTab] = useState<"ly-thuyet" | "bai-tap">("ly-thuyet");
  const [editing, setEditing] = useState(false);
  const [read, setRead] = useState(false);
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    if (scope === "main") {
      const { data: t } = await supabase.from("grammar_topics").select("id,position,name_vi").eq("slug", key!).maybeSingle();
      if (!t) { setMissing(true); return; }
      setTopicId(t.id); setTitle(`${t.position}. ${t.name_vi}`);
      const { data: l } = await supabase.from("grammar_lessons").select("*").eq("topic_id", t.id).maybeSingle();
      setLesson({ ...EMPTY_LESSON, ...(l ?? {}), examples: (l?.examples as Lesson["examples"]) ?? [] });
    } else {
      const { data: x } = await supabase.from("extended_grammar_topics").select("*").eq("id", key!).maybeSingle();
      if (!x) { setMissing(true); return; }
      setTopicId(x.id); setTitle(x.title); setCategory(x.category);
      setLesson({ ...EMPTY_LESSON, ...x, examples: (x.examples as Lesson["examples"]) ?? [] });
    }
  }, [scope, key]);
  useEffect(() => { load(); }, [load]);

  const itemType = scope === "main" ? "grammar_topic" : "extended_topic";
  useEffect(() => {
    if (!topicId) return;
    supabase.from("user_progress").select("status").eq("item_type", itemType).eq("item_id", topicId).maybeSingle().then(({ data }) => setRead(data?.status === "learned"));
  }, [topicId, itemType]);

  async function toggleRead() {
    if (!topicId) return;
    if (read) await supabase.from("user_progress").delete().eq("item_type", itemType).eq("item_id", topicId);
    else {
      await supabase.from("user_progress").upsert({ item_type: itemType, item_id: topicId, status: "learned", updated_at: new Date().toISOString() });
      await supabase.rpc("log_activity", { p_activity: "grammar_lesson", p_ref: topicId });
    }
    setRead(!read);
  }

  if (missing) return <div className="card text-sm">Không tìm thấy chuyên đề. <Link className="text-brand underline" to="/ngu-phap">Quay lại</Link></div>;
  const empty = !FIELDS.some(([k]) => lesson[k]) && lesson.examples.length === 0;

  return (
    <div className="space-y-4">
      <Link to="/ngu-phap" className="text-sm text-brand">← Danh sách chuyên đề</Link>
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="flex gap-1 rounded-lg border border-line bg-surface p-1 text-sm font-medium">
        <button onClick={() => setTab("ly-thuyet")} className={`min-h-[40px] flex-1 rounded-md ${tab === "ly-thuyet" ? "bg-brand text-brand-ink" : "text-muted"}`}>Lý thuyết</button>
        <button onClick={() => setTab("bai-tap")} className={`min-h-[40px] flex-1 rounded-md ${tab === "bai-tap" ? "bg-brand text-brand-ink" : "text-muted"}`}>Bài tập</button>
      </div>

      {tab === "ly-thuyet" && (
        <>
          {isAdmin && <button className="btn-ghost w-full" onClick={() => setEditing(true)}>Chỉnh sửa nội dung bài học</button>}
          {empty && <div className="card text-sm text-muted">Chuyên đề này chưa có nội dung bài học.{isAdmin ? " Bấm “Chỉnh sửa nội dung bài học” để thêm." : " Nội dung sẽ được bổ sung sau."}</div>}
          {FIELDS.map(([k, label]) => lesson[k] && (
            <section key={k} className="card"><h3 className="mb-1 font-semibold">{label}</h3><div className="whitespace-pre-wrap text-sm leading-relaxed">{lesson[k]}</div></section>
          ))}
          {lesson.examples.length > 0 && (
            <section className="card"><h3 className="mb-2 font-semibold">Ví dụ</h3>
              <ul className="space-y-2 text-sm">{lesson.examples.map((e, i) => <li key={i}><div>{e.en}</div><div className="text-muted">{e.vi}</div></li>)}</ul>
            </section>
          )}
          {!empty && <button className={read ? "btn-ghost w-full" : "btn-primary w-full"} onClick={toggleRead}>{read ? "Bỏ đánh dấu đã học lý thuyết" : "Đánh dấu đã học lý thuyết"}</button>}
        </>
      )}

      {tab === "bai-tap" && topicId && <Exercises scope={scope} topicId={topicId} isAdmin={isAdmin} />}

      {editing && topicId && (
        <Editor scope={scope} topicId={topicId} title={title} category={category} lesson={lesson}
          onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />
      )}
    </div>
  );
}

function Exercises({ scope, topicId, isAdmin }: { scope: "main" | "ext"; topicId: string; isAdmin: boolean }) {
  const [qs, setQs] = useState<Q[] | null>(null);
  const [level, setLevel] = useState("basic");
  const [kind, setKind] = useState("");
  const [run, setRun] = useState<Q[] | null>(null);

  useEffect(() => {
    const col = scope === "main" ? "grammar_topic_id" : "extended_topic_id";
    supabase.from("questions").select("*, question_options(*)").eq(col, topicId).eq("module", "grammar").order("created_at")
      .then(({ data }) => setQs(((data as Q[]) ?? []).map((q) => ({ ...q, question_options: [...(q.question_options ?? [])].sort((a, b) => a.label.localeCompare(b.label)) }))));
  }, [scope, topicId]);

  if (run) return <QuizRunner questions={run} module="grammar" onExit={() => setRun(null)} />;
  if (!qs) return <p className="text-sm text-muted">Đang tải…</p>;
  if (qs.length === 0) return <div className="card text-sm text-muted">Chuyên đề này chưa có bài tập.{isAdmin ? " Bài tập được nhập bằng file ở trang Admin (Giai đoạn 8)." : ""}</div>;

  const pool = qs.filter((q) => (level === "mix" || q.difficulty === level) && (!kind || q.kind === kind));
  const count = (l: string) => qs.filter((q) => q.difficulty === l).length;
  const kinds = [...new Set(qs.map((q) => q.kind))];
  return (
    <div className="space-y-3">
      <select className="input" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Mức độ">
        {["basic", "medium", "advanced"].map((l) => <option key={l} value={l}>{LEVEL_VI[l]} ({count(l)} câu)</option>)}
        <option value="mix">Bài tập tổng hợp ({qs.length} câu)</option>
      </select>
      <select className="input" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Dạng bài">
        <option value="">Mọi dạng bài</option>{kinds.map((k) => <option key={k} value={k}>{KIND_VI[k] ?? k}</option>)}
      </select>
      <button className="btn-primary w-full" disabled={pool.length === 0} onClick={() => setRun(level === "mix" ? shuffle(pool) : pool)}>
        {pool.length ? `Bắt đầu (${pool.length} câu)` : "Chưa có câu nào ở lựa chọn này"}
      </button>
    </div>
  );
}

function Editor({ scope, topicId, title, category, lesson, onClose, onSaved }: {
  scope: "main" | "ext"; topicId: string; title: string; category: string | null; lesson: Lesson; onClose: () => void; onSaved: () => void;
}) {
  const [t, setT] = useState(scope === "ext" ? title : "");
  const [c, setC] = useState(category ?? "");
  const [f, setF] = useState<Record<string, string>>(Object.fromEntries(FIELDS.map(([k]) => [k, lesson[k] ?? ""])));
  const [ex, setEx] = useState(examplesToText(lesson.examples));
  const [msg, setMsg] = useState<string | null>(null);

  async function save() {
    const body = { ...Object.fromEntries(FIELDS.map(([k]) => [k, f[k].trim() || null])), examples: parseExamples(ex), updated_at: new Date().toISOString() };
    const { error } = scope === "main"
      ? await supabase.from("grammar_lessons").upsert({ topic_id: topicId, ...body }, { onConflict: "topic_id" })
      : await supabase.from("extended_grammar_topics").update({ title: t.trim() || "Chuyên đề", category: c.trim() || null, ...body }).eq("id", topicId);
    if (error) setMsg("Chưa lưu được: " + error.message); else onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center" role="dialog" aria-modal="true">
      <div className="max-h-[92%] w-full max-w-2xl space-y-3 overflow-y-auto rounded-t-2xl bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] md:rounded-2xl">
        <h3 className="text-lg font-semibold">Chỉnh sửa bài học</h3>
        {scope === "ext" && (<>
          <label className="block text-sm">Tên chuyên đề<input className="input mt-1" value={t} onChange={(e) => setT(e.target.value)} /></label>
          <label className="block text-sm">Phân loại<input className="input mt-1" value={c} onChange={(e) => setC(e.target.value)} placeholder="Ví dụ: Cấu trúc câu" /></label>
        </>)}
        {FIELDS.map(([k, label]) => (
          <label key={k} className="block text-sm">{label}
            <textarea className="input mt-1 min-h-[96px] py-2" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
          </label>
        ))}
        <label className="block text-sm">Ví dụ (mỗi dòng: câu tiếng Anh | nghĩa tiếng Việt)
          <textarea className="input mt-1 min-h-[120px] py-2" value={ex} onChange={(e) => setEx(e.target.value)} />
        </label>
        {msg && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{msg}</p>}
        <div className="flex gap-2"><button className="btn-primary flex-1" onClick={save}>Lưu</button><button className="btn-ghost flex-1" onClick={onClose}>Hủy</button></div>
      </div>
    </div>
  );
}
