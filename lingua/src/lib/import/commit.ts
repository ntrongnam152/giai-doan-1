import { supabase } from "../supabase";
import { parseExamples } from "../grammar";
import { isExam, missingAnswer, moduleOf, resolveGrammarTopic, type Ctx } from "./analyze";
import { LESSON_FIELDS, optKeys, splitList, type Kind, type Rec, type Target } from "./model";
import type { Source } from "./readers";

export type ExamMeta = { title: string; year: string; mode: "practice" | "mock"; duration: string; maxScore: string; config: string };
export type CommitArgs = {
  src: Source; kind: Kind; target: Target; recs: Rec[]; dupMode: "skip" | "update"; skipNoAnswer: boolean; ctx: Ctx;
  exam: ExamMeta; grammarTopicId: string; extTopicId: string; hsaCategory: string; showNow: boolean;
};
export type CommitResult = { fileId: string | null; imported: number; updated: number; skipped: number; errors: string[] };

const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const nul = (s: string | undefined) => (s && s.trim() ? s.trim() : null);

export const vocabRow = (f: Record<string, string>, tid: Record<string, string>) => ({
  word: f.word, ipa: nul(f.ipa), audio_url: nul(f.audio_url), pos: nul(f.pos), meaning_vi: f.meaning_vi, definition_en: nul(f.definition_en), example_en: nul(f.example_en), example_vi: nul(f.example_vi),
  synonyms: splitList(f.synonyms), antonyms: splitList(f.antonyms), collocations: splitList(f.collocations), phrasal_verbs: splitList(f.phrasal_verbs),
  level: f.level, topic_id: tid[f.topic_slug] ?? null, importance: f.importance ? Number(f.importance) : 2,
});

export function eligible(r: Rec, a: Pick<CommitArgs, "dupMode" | "skipNoAnswer" | "kind">) {
  if (r.skip || r.issues.length) return false;
  if (r.dup === "file") return false;
  if (r.dup === "db" && a.dupMode !== "update") return false;
  if (a.kind === "questions" && a.skipNoAnswer && missingAnswer(r.f)) return false;
  return true;
}

export async function commitJob(a: CommitArgs): Promise<CommitResult> {
  const res: CommitResult = { fileId: null, imported: 0, updated: 0, skipped: 0, errors: [] };
  const todo = a.recs.filter((r) => eligible(r, a));
  res.skipped = a.recs.length - todo.length;
  const { data: file, error: fe } = await supabase.from("uploaded_files").insert({
    file_name: a.src.name, file_type: a.src.ext, data_kind: `${a.kind}:${a.target}`, status: "uploaded", warnings: a.src.warnings,
  }).select("id").single();
  if (fe || !file) { res.errors.push("Không tạo được bản ghi file. Kiểm tra đã chạy 008_admin_import.sql và bạn là Admin."); return res; }
  const fileId = file.id as string; res.fileId = fileId;
  const up = await supabase.storage.from("imports").upload(`${fileId}/${a.src.name}`, a.src.file);
  if (!up.error) await supabase.from("uploaded_files").update({ storage_path: `${fileId}/${a.src.name}` }).eq("id", fileId);

  try {
    if (a.kind === "vocab") await vocab(a, todo, fileId, res);
    else if (a.kind === "questions") await questions(a, todo, fileId, res);
    else await lessons(a, todo, fileId, res);
  } catch (e) { res.errors.push("Lỗi bất ngờ: " + (e as Error).message); }

  const ok = res.imported + res.updated;
  await supabase.from("uploaded_files").update({ status: ok > 0 ? "imported" : "failed" }).eq("id", fileId);
  await supabase.from("import_logs").insert({ file_id: fileId, data_kind: `${a.kind}:${a.target}`, rows_total: a.recs.length, rows_imported: res.imported + res.updated,
    rows_skipped: res.skipped, rows_duplicate: a.recs.filter((r) => r.dup !== "none").length, note: res.errors.slice(0, 5).join(" | ") || null });
  await supabase.from("imported_data").insert({ file_id: fileId, data_kind: a.kind, status: "confirmed", payload: { target: a.target, records: todo.slice(0, 2000).map((r) => r.f) } });
  return res;
}

async function insertBatches(table: string, rows: Record<string, unknown>[], size: number, res: CommitResult, label: (r: Record<string, unknown>) => string) {
  for (const c of chunk(rows, size)) {
    const { error } = await supabase.from(table).insert(c);
    if (!error) { res.imported += c.length; continue; }
    for (const r of c) { // tìm bản ghi lỗi
      const { error: e1 } = await supabase.from(table).insert(r);
      if (e1) { res.errors.push(`${label(r)}: ${e1.message}`); res.skipped++; } else res.imported++;
    }
  }
}

async function vocab(a: CommitArgs, todo: Rec[], fileId: string, res: CommitResult) {
  const { data: tp } = await supabase.from("vocabulary_topics").select("id,slug");
  const tid = Object.fromEntries(((tp as { id: string; slug: string }[]) ?? []).map((t) => [t.slug, t.id]));
  const row = (f: Record<string, string>) => vocabRow(f, tid);
  const fresh = todo.filter((r) => r.dup !== "db");
  await insertBatches("vocabulary", fresh.map((r) => ({ ...row(r.f), import_file_id: fileId })), 200, res, (r) => String(r.word));
  for (const r of todo.filter((r) => r.dup === "db")) {
    const { error } = await supabase.from("vocabulary").update(row(r.f)).eq("id", r.dupId!);
    if (error) res.errors.push(`${r.f.word}: ${error.message}`); else res.updated++;
  }
}

async function questions(a: CommitArgs, todo: Rec[], fileId: string, res: CommitResult) {
  let examId: string | null = null;
  if (isExam(a.target)) {
    let config: unknown = {};
    try { config = a.exam.config.trim() ? JSON.parse(a.exam.config) : {}; } catch { res.errors.push("Cấu hình (JSON) của đề không hợp lệ."); return; }
    const { data, error } = await supabase.from("mock_exams").insert({
      exam_type: moduleOf(a.target), mode: a.exam.mode, title: a.exam.title.trim() || a.src.name, year: a.exam.year ? Number(a.exam.year) : null,
      duration_minutes: a.exam.duration ? Number(a.exam.duration) : null, max_score: a.exam.maxScore ? Number(a.exam.maxScore) : null, config, import_file_id: fileId,
    }).select("id").single();
    if (error || !data) { res.errors.push("Không tạo được đề thi: " + (error?.message ?? "")); return; }
    examId = data.id as string;
  }
  const passIds: Record<string, string> = {}, passRows: Record<string, unknown>[] = [];
  const fresh = todo.filter((r) => r.dup !== "db");
  fresh.forEach((r) => {
    const b = r.f.passage_body; if (!b || passIds[b]) return;
    const id = crypto.randomUUID(); passIds[b] = id; passRows.push({ id, title: nul(r.f.passage_title), body: b, import_file_id: fileId });
  });
  for (const c of chunk(passRows, 100)) { const { error } = await supabase.from("passages").insert(c); if (error) res.errors.push("Đoạn văn: " + error.message); }

  const qRows: Record<string, unknown>[] = [], oRows: Record<string, unknown>[] = [];
  fresh.forEach((r, i) => {
    const f = r.f, id = crypto.randomUUID(), hasOpts = optKeys.filter((k) => f[k]).length >= 2, ok = !missingAnswer(f);
    qRows.push({
      id, module: moduleOf(a.target), kind: f.kind, difficulty: f.difficulty || "basic", stem: f.stem, passage_id: f.passage_body ? passIds[f.passage_body] : null,
      answer_text: hasOpts ? null : nul(f.answer_text), explanation_vi: nul(f.explanation), has_official_answer: ok,
      grammar_topic_id: a.target === "grammar_main_q" ? a.grammarTopicId : null, extended_topic_id: a.target === "grammar_ext_q" ? a.extTopicId : null,
      exam_id: examId, exam_position: examId ? Number(f.position) || i + 1 : null, import_file_id: fileId,
    });
    if (hasOpts) optKeys.forEach((k, j) => { if (f[k]) oRows.push({ question_id: id, label: "ABCD"[j], body: f[k], is_correct: ok && f.correct === "ABCD"[j] }); });
  });
  let qOk = 0;
  for (const c of chunk(qRows, 100)) {
    const { error } = await supabase.from("questions").insert(c);
    if (error) res.errors.push("Câu hỏi: " + error.message); else qOk += c.length;
  }
  for (const c of chunk(oRows, 400)) { const { error } = await supabase.from("question_options").insert(c); if (error) res.errors.push("Phương án: " + error.message); }
  res.imported += qOk; res.skipped += qRows.length - qOk;

  for (const r of todo.filter((r) => r.dup === "db")) {
    const f = r.f, hasOpts = optKeys.filter((k) => f[k]).length >= 2, ok = !missingAnswer(f);
    const { error } = await supabase.from("questions").update({ kind: f.kind, difficulty: f.difficulty || "basic", answer_text: hasOpts ? null : nul(f.answer_text), explanation_vi: nul(f.explanation), has_official_answer: ok }).eq("id", r.dupId!);
    if (error) { res.errors.push(`${f.stem.slice(0, 40)}: ${error.message}`); continue; }
    if (hasOpts) {
      const { data: ex } = await supabase.from("question_options").select("id,label").eq("question_id", r.dupId!);
      const have = Object.fromEntries(((ex as { id: string; label: string }[]) ?? []).map((o) => [o.label, o.id]));
      for (const [j, k] of optKeys.entries()) {
        const L = "ABCD"[j];
        if (f[k] && have[L]) await supabase.from("question_options").update({ body: f[k], is_correct: ok && f.correct === L }).eq("id", have[L]);
        else if (f[k]) await supabase.from("question_options").insert({ question_id: r.dupId, label: L, body: f[k], is_correct: ok && f.correct === L });
        else if (have[L]) await supabase.from("question_options").delete().eq("id", have[L]);
      }
    }
    res.updated++;
  }
}

async function lessons(a: CommitArgs, todo: Rec[], fileId: string, res: CommitResult) {
  const keys = LESSON_FIELDS[a.target as "lesson_main" | "lesson_ext" | "lesson_hsa"].map((f) => f.key).filter((k) => !["topic", "title", "category", "examples"].includes(k));
  const pick = (f: Record<string, string>) => ({ ...Object.fromEntries(keys.filter((k) => f[k]).map((k) => [k, f[k]])), ...(f.examples ? { examples: parseExamples(f.examples) } : {}), updated_at: new Date().toISOString() });
  if (a.target === "lesson_main") {
    for (const r of todo) {
      const tid = a.grammarTopicId || resolveGrammarTopic(r.f.topic ?? "", a.ctx.gTopics)?.id;
      if (!tid) { res.errors.push(`${r.f.title || r.f.topic}: không xác định được chuyên đề`); res.skipped++; continue; }
      const { error } = await supabase.from("grammar_lessons").upsert({ topic_id: tid, ...pick(r.f) }, { onConflict: "topic_id" }); // chỉ ghi đè các mục có trong file
      if (error) res.errors.push(error.message); else r.dup === "db" ? res.updated++ : res.imported++;
    }
  } else if (a.target === "lesson_ext") {
    const { data: last } = await supabase.from("extended_grammar_topics").select("sort_order").order("sort_order", { ascending: false }).limit(1);
    let order = ((last as { sort_order: number }[])?.[0]?.sort_order ?? 0);
    for (const r of todo) {
      if (r.dup === "db") { const { error } = await supabase.from("extended_grammar_topics").update({ ...pick(r.f), ...(r.f.category ? { category: r.f.category } : {}) }).eq("id", r.dupId!); if (error) res.errors.push(error.message); else res.updated++; continue; }
      const { error } = await supabase.from("extended_grammar_topics").insert({ title: r.f.title, category: nul(r.f.category), sort_order: ++order, is_hidden: !a.showNow, import_file_id: fileId, ...pick(r.f) });
      if (error) res.errors.push(`${r.f.title}: ${error.message}`); else res.imported++;
    }
  } else {
    const { data: last } = await supabase.from("hsa_lessons").select("sort_order").eq("category_id", a.hsaCategory).order("sort_order", { ascending: false }).limit(1);
    let order = ((last as { sort_order: number }[])?.[0]?.sort_order ?? 0);
    for (const r of todo) {
      if (r.dup === "db") { const { error } = await supabase.from("hsa_lessons").update(pick(r.f)).eq("id", r.dupId!); if (error) res.errors.push(error.message); else res.updated++; continue; }
      const { error } = await supabase.from("hsa_lessons").insert({ category_id: a.hsaCategory, title: r.f.title, sort_order: ++order, is_hidden: !a.showNow, import_file_id: fileId, ...pick(r.f) });
      if (error) res.errors.push(`${r.f.title}: ${error.message}`); else res.imported++;
    }
  }
}
