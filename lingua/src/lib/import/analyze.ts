import { supabase } from "../supabase";
import { KIND_LIST, nk, normalizeRec, optKeys, type Kind, type Rec, type Target } from "./model";

export type GTopic = { id: string; position: number; slug: string; name_vi: string };
export type Ctx = { topicMap: Record<string, string>; gTopics: GTopic[]; fixedGrammarTopic: string; hsaCategory: string };

export const moduleOf = (t: Target) => (t === "thpt_practice" || t === "thpt_exam" ? "thpt" : t === "hsa_practice" || t === "hsa_exam" ? "hsa" : "grammar");
export const isExam = (t: Target) => t === "thpt_exam" || t === "hsa_exam";

export function resolveGrammarTopic(s: string, topics: GTopic[]): GTopic | null {
  const raw = s.trim(); if (!raw) return null;
  const num = raw.match(/^(\d{1,2})(?:\D|$)/);
  if (num) { const t = topics.find((x) => x.position === Number(num[1])); if (t) return t; }
  const n = nk(raw);
  return topics.find((t) => nk(t.name_vi) === n || t.slug === n.replace(/ /g, "-")) ?? topics.find((t) => n.length >= 6 && nk(t.name_vi).includes(n)) ?? null;
}
export const missingAnswer = (f: Record<string, string>) => {
  const n = optKeys.filter((k) => f[k]).length;
  return n >= 2 ? !(/^[A-D]$/.test(f.correct) && f["opt" + f.correct]) : !f.answer_text;
};
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

/** Kiểm tra từng bản ghi + phát hiện trùng lặp (trong file và trong cơ sở dữ liệu). Không tự bổ sung nội dung thiếu. */
export async function analyze(kind: Kind, target: Target, recs: Rec[], ctx: Ctx): Promise<Rec[]> {
  const out: Rec[] = recs.map((r) => {
    const f = normalizeRec(kind, r.f), issues: string[] = [], warn: string[] = r.warn.filter((w) => w.startsWith("Đáp án ngay dưới câu"));
    if (kind === "vocab") {
      if (!f.word) issues.push("Thiếu từ tiếng Anh");
      if (!f.meaning_vi) issues.push("Thiếu nghĩa tiếng Việt");
      if (!["A2", "B1", "B2", "C1"].includes(f.level)) issues.push("Cấp độ phải là A2, B1, B2 hoặc C1");
      if (!f.importance) warn.push("Mức quan trọng để trống, sẽ dùng mặc định 2"); else if (!["1", "2", "3"].includes(f.importance)) issues.push("Mức quan trọng phải là 1, 2 hoặc 3");
      if (f.topic_slug) { const s = ctx.topicMap[nk(f.topic_slug)]; if (s) f.topic_slug = s; else warn.push(`Chủ đề “${f.topic_slug}” không có trong hệ thống, từ sẽ không thuộc chủ đề nào`); } else warn.push("Chưa có chủ đề");
      if (!f.ipa) warn.push("Chưa có phiên âm");
    } else if (kind === "questions") {
      const n = optKeys.filter((k) => f[k]).length;
      if (!f.stem) issues.push("Thiếu nội dung câu hỏi");
      if (n === 1) issues.push("Chỉ có 1 phương án. Cần ít nhất 2, hoặc để trống cả bốn (câu điền từ, viết lại câu)");
      if (!KIND_LIST.includes(f.kind)) issues.push("Dạng câu hỏi không hợp lệ");
      if (f.difficulty && !["basic", "medium", "advanced"].includes(f.difficulty)) issues.push("Mức độ phải là Cơ bản, Trung bình hoặc Nâng cao");
      else if (!f.difficulty) warn.push("Mức độ để trống, sẽ dùng Cơ bản");
      if (missingAnswer(f)) warn.push(n >= 2 && f.correct ? "Đáp án chưa khớp phương án nào, câu này không tính điểm đến khi bổ sung" : "Thiếu đáp án: câu này vẫn nhập được nhưng không tính điểm đến khi Admin bổ sung");
      if (!f.explanation) warn.push("Chưa có lời giải");
      if ((f.kind === "cloze" || f.kind === "reading") && !f.passage_body) warn.push("Câu đọc hiểu/Cloze chưa có đoạn văn");
    } else {
      const hasContent = Object.entries(f).some(([k, v]) => !["title", "topic", "category"].includes(k) && v);
      if (target === "lesson_main") { if (!ctx.fixedGrammarTopic && !resolveGrammarTopic(f.topic ?? "", ctx.gTopics)) issues.push("Không xác định được chuyên đề (ghi số 1 đến 21 hoặc đúng tên chuyên đề)"); }
      else if (!f.title) issues.push("Thiếu tiêu đề");
      if (!hasContent) issues.push("Không có nội dung nào");
    }
    return { ...r, f, issues, warn, dup: "none", dupId: undefined };
  });

  // trùng trong file
  const seen = new Set<string>();
  out.forEach((r) => {
    const f = r.f;
    const k = kind === "vocab" ? `${f.word.toLowerCase()}|${f.pos}` : kind === "questions" ? (isExam(target) || f.passage_body ? "" : f.stem.toLowerCase()) :
      target === "lesson_main" ? String(ctx.fixedGrammarTopic || resolveGrammarTopic(f.topic ?? "", ctx.gTopics)?.id || "") : (f.title ?? "").toLowerCase();
    if (!k || k === "|") return;
    if (seen.has(k)) { r.dup = "file"; r.warn.push("Trùng với một bản ghi khác trong cùng file"); } else seen.add(k);
  });

  // trùng trong cơ sở dữ liệu
  try {
    if (kind === "vocab") {
      const words = [...new Set(out.filter((r) => r.f.word).map((r) => r.f.word))];
      const found: Record<string, string> = {};
      for (const c of chunk(words, 300)) {
        const { data } = await supabase.rpc("vocab_existing", { p_words: c });
        ((data as { id: string; word: string; pos: string | null }[]) ?? []).forEach((x) => { found[`${x.word.toLowerCase()}|${x.pos ?? ""}`] = x.id; });
      }
      out.forEach((r) => { const id = found[`${r.f.word.toLowerCase()}|${r.f.pos}`]; if (id && r.dup === "none") { r.dup = "db"; r.dupId = id; r.warn.push("Từ này đã có trong kho"); } });
    } else if (kind === "questions" && !isExam(target)) {
      const stems = [...new Set(out.filter((r) => r.f.stem && !r.f.passage_body).map((r) => r.f.stem))];
      const found: Record<string, string> = {};
      for (const c of chunk(stems, 200)) {
        const { data } = await supabase.rpc("questions_existing", { p_module: moduleOf(target), p_stems: c });
        ((data as { id: string; stem: string }[]) ?? []).forEach((x) => { found[x.stem.trim().toLowerCase()] = x.id; });
      }
      out.forEach((r) => { const id = found[r.f.stem.trim().toLowerCase()]; if (id && r.dup === "none") { r.dup = "db"; r.dupId = id; r.warn.push("Câu hỏi này đã có trong ngân hàng"); } });
    } else if (kind === "lesson") {
      if (target === "lesson_main") {
        const { data } = await supabase.from("grammar_lessons").select("topic_id,theory,formulas");
        const has = new Set(((data as { topic_id: string; theory: string | null; formulas: string | null }[]) ?? []).filter((x) => x.theory || x.formulas).map((x) => x.topic_id));
        out.forEach((r) => { const id = ctx.fixedGrammarTopic || resolveGrammarTopic(r.f.topic ?? "", ctx.gTopics)?.id; if (id && has.has(id) && r.dup === "none") { r.dup = "db"; r.dupId = id; r.warn.push("Chuyên đề này đã có nội dung bài học"); } });
      } else {
        const titles = out.map((r) => r.f.title).filter(Boolean);
        const q = target === "lesson_ext" ? supabase.from("extended_grammar_topics").select("id,title") : supabase.from("hsa_lessons").select("id,title").eq("category_id", ctx.hsaCategory);
        const { data } = titles.length ? await q.in("title", titles) : { data: [] };
        const m = Object.fromEntries(((data as { id: string; title: string }[]) ?? []).map((x) => [x.title.toLowerCase(), x.id]));
        out.forEach((r) => { const id = m[(r.f.title ?? "").toLowerCase()]; if (id && r.dup === "none") { r.dup = "db"; r.dupId = id; r.warn.push("Đã có bài cùng tiêu đề"); } });
      }
    }
  } catch { out.forEach((r) => r.warn.push("Không kiểm tra được trùng lặp trong cơ sở dữ liệu (cần chạy file 008_admin_import.sql)")); }
  return out;
}
