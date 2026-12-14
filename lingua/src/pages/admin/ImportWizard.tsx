import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../lib/supabase";
import Modal from "../../components/Modal";
import FieldsForm from "../../components/FieldsForm";
import { analyze, isExam, missingAnswer, type GTopic } from "../../lib/import/analyze";
import { commitJob, eligible, type CommitResult, type ExamMeta } from "../../lib/import/commit";
import {
  fieldsFor, guessMapping, KIND_LABEL, KIND_LIST, LESSON_FIELDS, mappingScore, QUESTION_FIELDS, recsFromTable, TARGETS, VOCAB_FIELDS, nk,
  type FieldDef, type Kind, type Rec, type Target,
} from "../../lib/import/model";
import { detectKindFromLines, parseLessonLines, parseQuestionLines } from "../../lib/import/textparse";
import type { Source } from "../../lib/import/readers";

type Base = { topicMap: Record<string, string>; gTopics: GTopic[]; extTopics: { id: string; title: string }[]; hsaCats: { id: string; code: string; name_vi: string }[] };
type Ready = Record<number, (() => Promise<void>) | null>;

function template(kind: "vocab" | "questions" | "lesson") {
  const head = kind === "vocab" ? VOCAB_FIELDS.map((f) => f.key) : kind === "questions" ? QUESTION_FIELDS.map((f) => f.key) : ["title", "theory", "formulas", "usage", "signs", "special_cases", "common_errors", "exam_tips", "examples"];
  const url = URL.createObjectURL(new Blob(["\uFEFF" + head.join(",") + "\n"], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = `mau_${kind}.csv`; a.click(); URL.revokeObjectURL(url);
}

export default function ImportWizard() {
  const [srcs, setSrcs] = useState<{ id: number; src: Source }[]>([]);
  const [base, setBase] = useState<Base | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = useRef<Ready>({});
  const [allMsg, setAllMsg] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [t, g, e, h] = await Promise.all([
        supabase.from("vocabulary_topics").select("slug,name_vi,name_en"), supabase.from("grammar_topics").select("id,position,slug,name_vi").order("position"),
        supabase.from("extended_grammar_topics").select("id,title").order("sort_order"), supabase.from("hsa_categories").select("id,code,name_vi").order("sort_order"),
      ]);
      if (t.error || g.error || h.error) { setErr("Không tải được dữ liệu nền. Kiểm tra đã chạy các file SQL 001 đến 008 chưa."); return; }
      const topicMap: Record<string, string> = {};
      ((t.data as { slug: string; name_vi: string; name_en: string }[]) ?? []).forEach((x) => { topicMap[nk(x.slug)] = x.slug; topicMap[nk(x.name_vi)] = x.slug; topicMap[nk(x.name_en)] = x.slug; });
      setBase({ topicMap, gTopics: (g.data as GTopic[]) ?? [], extTopics: (e.data as Base["extTopics"]) ?? [], hsaCats: (h.data as Base["hsaCats"]) ?? [] });
    })();
  }, []);

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const { readSource } = await import("../../lib/import/readers");
    const out: { id: number; src: Source }[] = [];
    for (const f of Array.from(files)) out.push({ id: Date.now() + out.length, src: await readSource(f) });
    setSrcs((s) => [...s, ...out]); setBusy(false);
  }
  async function runAll() {
    const fns = Object.values(ready.current).filter(Boolean) as (() => Promise<void>)[];
    if (!fns.length) { setAllMsg("Chưa có file nào sẵn sàng để nhập."); return; }
    setAllMsg(null);
    for (const fn of fns) await fn();
    setAllMsg(`Đã xử lý ${fns.length} file. Xem kết quả ở từng file bên dưới.`);
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-2 text-sm">
        <div className="font-semibold">Quy trình: tải file → đọc nội dung → nhận diện loại dữ liệu → kiểm tra trùng → xem trước và sửa → xác nhận → lưu</div>
        <p className="text-muted">Hỗ trợ PDF, DOCX, XLSX, CSV, TXT, chọn được nhiều file cùng lúc. Hệ thống không đoán nội dung bị thiếu và không tự tạo đáp án. Câu thiếu đáp án vẫn nhập được nhưng bị đánh dấu và không tính điểm.</p>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="text-muted">File mẫu (CSV):</span>
          <button className="text-brand underline" onClick={() => template("vocab")}>Từ vựng</button>
          <button className="text-brand underline" onClick={() => template("questions")}>Câu hỏi</button>
          <button className="text-brand underline" onClick={() => template("lesson")}>Bài học</button>
        </div>
        <details className="text-xs text-muted"><summary className="cursor-pointer">Quy ước cho file PDF, DOCX, TXT</summary>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            <li>Câu hỏi: “Câu 1.” hoặc “1.”, phương án “A.” đến “D.”, đáp án “Đáp án: B”, lời giải “Giải thích: …”. Bảng đáp án cuối đề: dòng “Đáp án” rồi “1.A 2.B 3.C…”.</li>
            <li>Đoạn văn đọc hiểu/Cloze: đặt trong [PASSAGE tiêu đề] … [/PASSAGE] ngay trước các câu thuộc đoạn đó.</li>
            <li>Bài học: các dòng “Lý thuyết:”, “Công thức:”, “Cách sử dụng:”, “Dấu hiệu nhận biết:”, “Các trường hợp đặc biệt:”, “Lỗi thường gặp:”, “Mẹo làm bài thi:”, “Ví dụ:” (mỗi ví dụ một dòng: tiếng Anh | tiếng Việt). Với HSA: “Giải thích:”, “Cách áp dụng:”, “Lưu ý:”, “Lỗi thường gặp:”, “Mẹo làm bài:”. Dòng “# Tên bài” bắt đầu bài mới.</li>
            <li>Từ vựng: dùng bảng (XLSX, CSV, bảng trong DOCX) hoặc các dòng ngăn cách bằng | hoặc tab.</li>
          </ul></details>
      </div>
      {err && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{err}</p>}
      <label className="btn-primary w-full cursor-pointer">
        {busy ? "Đang đọc file…" : "Chọn file để tải lên"}
        <input type="file" multiple className="hidden" accept=".pdf,.docx,.xlsx,.xls,.csv,.txt" disabled={busy || !base} onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
      </label>
      {base && srcs.map((s) => (
        <JobPanel key={s.id} jid={s.id} src={s.src} ctxb={base} onReady={(id, fn) => { ready.current[id] = fn; }} onRemove={() => { delete ready.current[s.id]; setSrcs((x) => x.filter((y) => y.id !== s.id)); }} />
      ))}
      {srcs.length > 1 && <button className="btn-primary w-full" onClick={runAll}>Nhập tất cả các file đã sẵn sàng</button>}
      {allMsg && <p role="status" className="text-sm text-muted">{allMsg}</p>}
    </div>
  );
}

function JobPanel({ jid, src, ctxb, onReady, onRemove }: { jid: number; src: Source; ctxb: Base; onReady: (id: number, fn: (() => Promise<void>) | null) => void; onRemove: () => void }) {
  const [kind, setKind] = useState<Kind | "">("");
  const [target, setTarget] = useState<Target>("vocab");
  const [mode, setMode] = useState<"table" | "text">("table");
  const [tIdx, setTIdx] = useState(0);
  const [hasHeader, setHasHeader] = useState(true);
  const [mapping, setMapping] = useState<Record<string, number>>({});
  const [recs, setRecs] = useState<Rec[]>([]);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<string[]>([]);
  const [dupMode, setDupMode] = useState<"skip" | "update">("skip");
  const [skipNoAnswer, setSkipNoAnswer] = useState(false);
  const [exam, setExam] = useState<ExamMeta>({ title: src.name.replace(/\.[^.]+$/, ""), year: "", mode: "practice", duration: "", maxScore: "", config: "" });
  const [gTopic, setGTopic] = useState("");
  const [extTopic, setExtTopic] = useState("");
  const [hsaCat, setHsaCat] = useState(ctxb.hsaCats[0]?.id ?? "");
  const [showNow, setShowNow] = useState(false);
  const [edit, setEdit] = useState<number | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [show, setShow] = useState(100);
  const [res, setRes] = useState<CommitResult | null>(null);
  const [committing, setCommitting] = useState(false);
  const run = useRef(0);
  const tbl = src.tables[tIdx];
  const fields: FieldDef[] = useMemo(() => (kind ? fieldsFor(kind, target) : []), [kind, target]);
  const ctx = useMemo(() => ({ topicMap: ctxb.topicMap, gTopics: ctxb.gTopics, fixedGrammarTopic: target === "lesson_main" ? gTopic : "", hsaCategory: hsaCat }), [ctxb, target, gTopic, hsaCat]);

  useEffect(() => {
    let k: Kind | "" = "";
    const t = src.tables[0];
    if (t) {
      const hdr = t.rows[0] ?? [];
      const q = guessMapping(hdr, QUESTION_FIELDS), v = guessMapping(hdr, VOCAB_FIELDS);
      if (q.stem >= 0 && mappingScore(hdr, QUESTION_FIELDS) >= 3) k = "questions";
      else if (v.word >= 0 && mappingScore(hdr, VOCAB_FIELDS) >= 3) k = "vocab";
      else if (Math.max(...Object.values(LESSON_FIELDS).map((f) => mappingScore(hdr, f))) >= 3) k = "lesson";
    }
    if (!k && src.lines.length) k = detectKindFromLines(src.lines) ?? "";
    setKind(k); if (k) setTarget(TARGETS[k][0][0]);
    setMode(["csv", "xlsx", "xls"].includes(src.ext) || k === "vocab" || !src.lines.length ? "table" : "text");
  }, [src]);

  useEffect(() => {
    if (!kind || mode !== "table" || !tbl) return;
    setMapping(hasHeader ? guessMapping(tbl.rows[0] ?? [], fields) : Object.fromEntries(fields.map((f) => [f.key, -1])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, target, mode, tIdx, hasHeader]);

  const bkey = `${kind}|${target}|${mode}|${tIdx}|${hasHeader}|${JSON.stringify(mapping)}|${gTopic}|${hsaCat}`;
  useEffect(() => {
    if (!kind) { setRecs([]); return; }
    const my = ++run.current;
    setBusy(true); setRes(null);
    (async () => {
      let b: Rec[] = []; const nt: string[] = [];
      if (mode === "table") { if (tbl) b = recsFromTable(kind, fields, hasHeader ? tbl.rows.slice(1) : tbl.rows, mapping); }
      else if (kind === "questions") { const r = parseQuestionLines(src.lines); b = r.recs; if (r.ignored) nt.push(`${r.ignored} dòng không thuộc câu hỏi nào nên bị bỏ qua.`); nt.push(...r.notes); if (!r.recs.length) nt.push("Không nhận diện được câu hỏi nào. Kiểm tra quy ước “Câu 1.” và “A.”."); }
      else if (kind === "lesson") b = parseLessonLines(src.lines, target as "lesson_main" | "lesson_ext" | "lesson_hsa", src.name.replace(/\.[^.]+$/, ""));
      else nt.push("Từ vựng cần ở dạng bảng. Chuyển “Cách đọc” sang bảng.");
      const out = await analyze(kind, target, b, ctx);
      if (my === run.current) { setRecs(out); setNotes(nt); setBusy(false); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bkey]);

  const k2 = kind as Kind;
  const okN = recs.filter((r) => eligible(r, { dupMode, skipNoAnswer, kind: k2 })).length;
  const errN = recs.filter((r) => r.issues.length).length, dupN = recs.filter((r) => r.dup !== "none").length;
  const noAns = k2 === "questions" ? recs.filter((r) => !r.issues.length && missingAnswer(r.f)).length : 0;
  const need = (): string | null => {
    if (target === "grammar_main_q" && !gTopic) return "Chọn chuyên đề ngữ pháp";
    if (target === "grammar_ext_q" && !extTopic) return "Chọn chuyên đề mở rộng";
    if (target === "lesson_hsa" && !hsaCat) return "Chọn chuyên mục HSA";
    if (isExam(target) && !exam.title.trim()) return "Nhập tên đề";
    return null;
  };
  async function doCommit() {
    setCommitting(true);
    setRes(await commitJob({ src, kind: k2, target, recs, dupMode, skipNoAnswer, ctx, exam, grammarTopicId: gTopic, extTopicId: extTopic, hsaCategory: hsaCat, showNow }));
    setCommitting(false);
  }
  useEffect(() => { onReady(jid, kind && okN > 0 && !need() && !res && !committing ? doCommit : null); });
  useEffect(() => () => onReady(jid, null), [jid]); // eslint-disable-line react-hooks/exhaustive-deps

  async function saveEdit() {
    if (edit === null) return;
    setBusy(true);
    setRecs(await analyze(k2, target, recs.map((r, i) => (i === edit ? { ...r, f: form } : r)), ctx));
    setBusy(false); setEdit(null);
  }
  const summary = (r: Rec) => k2 === "vocab" ? `${r.f.word || "(trống)"} — ${r.f.meaning_vi}` : k2 === "questions" ? `Câu ${r.f.position}: ${r.f.stem.slice(0, 90)}` : r.f.title || r.f.topic || "(chưa có tiêu đề)";
  const colLabel = (i: number) => `Cột ${i + 1}${tbl ? ": " + ((hasHeader ? tbl.rows[0]?.[i] : tbl.rows[0]?.[i]) ?? "").slice(0, 24) : ""}`;
  const ncol = tbl ? Math.max(...tbl.rows.slice(0, 50).map((r) => r.length)) : 0;
  const selects: Record<string, string[]> = { kind: KIND_LIST, difficulty: ["", "basic", "medium", "advanced"], level: ["A2", "B1", "B2", "C1"], importance: ["", "1", "2", "3"], correct: ["", "A", "B", "C", "D"], topic_slug: ["", ...new Set(Object.values(ctxb.topicMap))] };
  const editFields = k2 === "questions" ? [...fields, { key: "answer_text", label: "Đáp án dạng văn bản (điền từ, viết lại; nhiều cách viết cách nhau bằng |)", aliases: [], area: true }] : fields;

  return (
    <section className="card space-y-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1"><div className="truncate font-semibold">{src.name}</div><div className="text-xs text-muted">{src.ext.toUpperCase()} • {(src.size / 1024).toFixed(0)} KB</div></div>
        <button className="p-1 text-sm text-muted underline" onClick={onRemove}>Bỏ file</button>
      </div>
      {src.fatal && <p role="alert" className="rounded-lg bg-red-500/10 p-2 text-sm text-red-600 dark:text-red-400">{src.fatal}</p>}
      {src.warnings.map((w, i) => <p key={i} className="rounded-lg bg-flame/10 p-2 text-xs text-flame">{w}</p>)}
      {!src.fatal && (<>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm">Loại dữ liệu
            <select className="input mt-1" value={kind} onChange={(e) => { const k = e.target.value as Kind | ""; setKind(k); if (k) setTarget(TARGETS[k][0][0]); }}>
              <option value="">(chọn loại dữ liệu)</option>{(Object.keys(KIND_LABEL) as Kind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
            </select></label>
          {kind && <label className="text-sm">Nhập vào
            <select className="input mt-1" value={target} onChange={(e) => setTarget(e.target.value as Target)}>{TARGETS[k2].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
        </div>
        {!kind && <p className="text-sm text-muted">Chưa tự nhận diện được loại dữ liệu. Hãy chọn thủ công.</p>}

        {kind && (<>
          {(target === "grammar_main_q" || target === "lesson_main") && (
            <label className="block text-sm">{target === "lesson_main" ? "Chuyên đề (để trống = tự nhận diện theo cột/tiêu đề)" : "Chuyên đề ngữ pháp *"}
              <select className="input mt-1" value={gTopic} onChange={(e) => setGTopic(e.target.value)}><option value="">{target === "lesson_main" ? "(tự nhận diện)" : "(chọn)"}</option>
                {ctxb.gTopics.map((t) => <option key={t.id} value={t.id}>{t.position}. {t.name_vi}</option>)}</select></label>)}
          {target === "grammar_ext_q" && (
            <label className="block text-sm">Chuyên đề mở rộng *
              <select className="input mt-1" value={extTopic} onChange={(e) => setExtTopic(e.target.value)}><option value="">(chọn)</option>{ctxb.extTopics.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select></label>)}
          {target === "lesson_hsa" && (
            <label className="block text-sm">Chuyên mục HSA *
              <select className="input mt-1" value={hsaCat} onChange={(e) => setHsaCat(e.target.value)}>{ctxb.hsaCats.map((c) => <option key={c.id} value={c.id}>{c.code}. {c.name_vi}</option>)}</select></label>)}
          {isExam(target) && (
            <div className="grid gap-2 rounded-lg border border-line p-3 text-sm sm:grid-cols-2">
              <label className="sm:col-span-2">Tên đề *<input className="input mt-1" value={exam.title} onChange={(e) => setExam({ ...exam, title: e.target.value })} /></label>
              <label>Năm<input className="input mt-1" value={exam.year} onChange={(e) => setExam({ ...exam, year: e.target.value })} inputMode="numeric" /></label>
              <label>Loại đề<select className="input mt-1" value={exam.mode} onChange={(e) => setExam({ ...exam, mode: e.target.value as "practice" | "mock" })}><option value="practice">Đề luyện tập</option><option value="mock">Đề thi thử</option></select></label>
              <label>Thời gian (phút), để trống = chưa cấu hình<input className="input mt-1" value={exam.duration} onChange={(e) => setExam({ ...exam, duration: e.target.value })} inputMode="numeric" /></label>
              <label>Thang điểm tối đa, để trống = chưa cấu hình<input className="input mt-1" value={exam.maxScore} onChange={(e) => setExam({ ...exam, maxScore: e.target.value })} inputMode="decimal" /></label>
              <label className="sm:col-span-2">Cấu hình các phần (JSON, tùy chọn)<textarea className="input mt-1 min-h-[60px] py-2 font-mono text-xs" placeholder='{"sections":[{"title":"Phần 1","start":1,"end":10}]}' value={exam.config} onChange={(e) => setExam({ ...exam, config: e.target.value })} /></label>
            </div>)}

          <div className="flex flex-wrap items-center gap-3 text-sm">
            {src.lines.length > 0 && src.tables.length > 0 && kind !== "vocab" && (
              <label>Cách đọc <select className="input ml-1 inline-block w-auto" value={mode} onChange={(e) => setMode(e.target.value as "table" | "text")}><option value="text">Văn bản</option><option value="table">Bảng</option></select></label>)}
            {mode === "table" && src.tables.length > 1 && (
              <label>Bảng dữ liệu <select className="input ml-1 inline-block w-auto" value={tIdx} onChange={(e) => setTIdx(Number(e.target.value))}>{src.tables.map((t, i) => <option key={i} value={i}>{t.name} ({t.rows.length} dòng)</option>)}</select></label>)}
            {mode === "table" && <label className="flex items-center gap-1"><input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} />Dòng đầu là tiêu đề cột</label>}
          </div>

          {mode === "table" && tbl && (
            <details open className="rounded-lg border border-line p-3"><summary className="cursor-pointer text-sm font-semibold">Ghép cột dữ liệu</summary>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {fields.map((fd) => (
                  <label key={fd.key} className="text-xs">{fd.label}
                    <select className="input mt-1 text-sm" value={mapping[fd.key] ?? -1} onChange={(e) => setMapping({ ...mapping, [fd.key]: Number(e.target.value) })}>
                      <option value={-1}>— bỏ qua —</option>{Array.from({ length: ncol }, (_, i) => <option key={i} value={i}>{colLabel(i)}</option>)}
                    </select></label>))}
              </div></details>)}

          {notes.map((n, i) => <p key={i} className="text-xs text-muted">{n}</p>)}
          {busy ? <p className="text-sm text-muted">Đang đọc và kiểm tra…</p> : (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <span>Tổng: <b>{recs.length}</b></span><span className="text-brand">Sẽ nhập: <b>{okN}</b></span>
                <span className={errN ? "text-red-600 dark:text-red-400" : "text-muted"}>Lỗi: <b>{errN}</b></span><span className={dupN ? "text-flame" : "text-muted"}>Trùng: <b>{dupN}</b></span>
                {k2 === "questions" && <span className={noAns ? "text-flame" : "text-muted"}>Thiếu đáp án: <b>{noAns}</b></span>}
              </div>
              {dupN > 0 && <label className="block text-sm">Bản ghi đã có trong hệ thống: <select className="input ml-1 inline-block w-auto" value={dupMode} onChange={(e) => setDupMode(e.target.value as "skip" | "update")}><option value="skip">Bỏ qua (an toàn)</option><option value="update">Cập nhật bản ghi đã có</option></select></label>}
              {noAns > 0 && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={skipNoAnswer} onChange={(e) => setSkipNoAnswer(e.target.checked)} />Bỏ qua các câu thiếu đáp án (mặc định: vẫn nhập, không tính điểm, báo để bổ sung)</label>}
              {recs.length > 0 && <p className="text-xs text-muted">Bản xem trước: bấm “Sửa” để chỉnh từng bản ghi, bỏ chọn để không nhập. Chưa có gì được lưu cho đến khi bạn bấm Xác nhận.</p>}
              <ul className="space-y-1">
                {recs.slice(0, show).map((r, i) => (
                  <li key={r.id} className={`rounded-lg border p-2 text-sm ${r.issues.length ? "border-red-500/50" : r.dup !== "none" || r.warn.length ? "border-flame/40" : "border-line"}`}>
                    <div className="flex items-center gap-2">
                      <input type="checkbox" checked={!r.skip} onChange={() => setRecs(recs.map((x, k) => (k === i ? { ...x, skip: !x.skip } : x)))} aria-label="Nhập bản ghi này" />
                      <span className="min-w-0 flex-1 truncate">{summary(r)}</span>
                      <button className="shrink-0 text-brand underline" onClick={() => { setForm({ ...r.f }); setEdit(i); }}>Sửa</button>
                    </div>
                    {[...r.issues.map((t) => ["e", t]), ...r.warn.map((t) => ["w", t])].map(([t, m], j) => <div key={j} className={`pl-6 text-xs ${t === "e" ? "text-red-600 dark:text-red-400" : "text-flame"}`}>{t === "e" ? "Lỗi: " : ""}{m}</div>)}
                  </li>))}
              </ul>
              {recs.length > show && <button className="btn-ghost w-full" onClick={() => setShow(show + 100)}>Xem thêm</button>}
            </div>)}

          {(target === "lesson_ext" || target === "lesson_hsa") && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showNow} onChange={(e) => setShowNow(e.target.checked)} />Hiện ngay cho người học (mặc định ẩn để Admin rà soát)</label>}
          {need() && <p className="text-sm text-flame">{need()}</p>}
          {res ? (
            <div role="status" className="space-y-1 rounded-lg bg-line/40 p-3 text-sm">
              <div className="font-semibold">Kết quả nhập</div>
              <div>Thêm mới: {res.imported} • Cập nhật: {res.updated} • Bỏ qua: {res.skipped}</div>
              {res.errors.slice(0, 6).map((e, i) => <div key={i} className="text-xs text-red-600 dark:text-red-400">{e}</div>)}
              {res.fileId && <div className="text-xs text-muted">Dữ liệu được ghi nhận trong Lịch sử nhập. Có thể xóa theo lần nhập ở mục file đã tải.</div>}
            </div>
          ) : <button className="btn-primary w-full" disabled={committing || busy || okN === 0 || !!need()} onClick={doCommit}>{committing ? "Đang lưu…" : `Xác nhận nhập ${okN} bản ghi`}</button>}
        </>)}
      </>)}

      {edit !== null && (
        <Modal title="Sửa bản ghi trước khi nhập" onClose={() => setEdit(null)}>
          <FieldsForm fields={editFields} values={form} onChange={(k, v) => setForm({ ...form, [k]: v })} selects={selects} />
          <div className="flex gap-2"><button className="btn-primary flex-1" onClick={saveEdit}>Lưu và kiểm tra lại</button><button className="btn-ghost flex-1" onClick={() => setEdit(null)}>Hủy</button></div>
        </Modal>)}
    </section>
  );
}
