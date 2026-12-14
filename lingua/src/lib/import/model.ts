export type Kind = "vocab" | "questions" | "lesson";
export type Target = "vocab" | "thpt_practice" | "hsa_practice" | "thpt_exam" | "hsa_exam" | "grammar_main_q" | "grammar_ext_q" | "lesson_main" | "lesson_ext" | "lesson_hsa";
export const TARGETS: Record<Kind, [Target, string][]> = {
  vocab: [["vocab", "Kho từ vựng"]],
  questions: [["thpt_practice", "Bài tập THPT"], ["hsa_practice", "Bài tập HSA"], ["thpt_exam", "Đề thi THPT (tạo đề mới)"], ["hsa_exam", "Đề thi HSA (tạo đề mới)"],
    ["grammar_main_q", "Bài tập của một chuyên đề ngữ pháp chính"], ["grammar_ext_q", "Bài tập của một chuyên đề mở rộng"]],
  lesson: [["lesson_main", "Bài học của chuyên đề ngữ pháp chính"], ["lesson_ext", "Chuyên đề mở rộng (tạo mới)"], ["lesson_hsa", "Lý thuyết HSA"]],
};
export const KIND_LABEL: Record<Kind, string> = { vocab: "Từ vựng", questions: "Câu hỏi / bài tập / đề thi", lesson: "Bài học lý thuyết" };

export type FieldDef = { key: string; label: string; aliases: string[]; area?: boolean; opts?: string[] };
export type Rec = { id: number; f: Record<string, string>; issues: string[]; warn: string[]; dup: "none" | "db" | "file"; dupId?: string; skip: boolean };

export const strip = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
export const nk = (s: string) => strip(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const F = (key: string, label: string, aliases: string[], extra: Partial<FieldDef> = {}): FieldDef => ({ key, label, aliases, ...extra });

export const VOCAB_FIELDS: FieldDef[] = [
  F("word", "Từ tiếng Anh *", ["word", "tu", "tu vung", "english", "tieng anh", "vocabulary"]),
  F("ipa", "Phiên âm IPA", ["ipa", "phien am", "pronunciation"]),
  F("audio_url", "Link âm thanh", ["audio", "audio url", "audio_url", "am thanh"]),
  F("pos", "Từ loại", ["pos", "part of speech", "tu loai", "loai tu", "type"]),
  F("meaning_vi", "Nghĩa tiếng Việt *", ["meaning", "nghia", "nghia tieng viet", "vietnamese", "meaning vi", "meaning_vi"], { area: true }),
  F("definition_en", "Định nghĩa tiếng Anh", ["definition", "definition en", "dinh nghia", "dinh nghia tieng anh"], { area: true }),
  F("example_en", "Ví dụ tiếng Anh", ["example", "example en", "vi du", "example sentence"], { area: true }),
  F("example_vi", "Dịch nghĩa ví dụ", ["example vi", "dich vi du", "dich nghia vi du", "vi du tieng viet"], { area: true }),
  F("synonyms", "Từ đồng nghĩa", ["synonyms", "synonym", "dong nghia", "tu dong nghia"]),
  F("antonyms", "Từ trái nghĩa", ["antonyms", "antonym", "trai nghia", "tu trai nghia"]),
  F("collocations", "Collocations", ["collocations", "collocation", "cum tu di kem"]),
  F("phrasal_verbs", "Phrasal verbs", ["phrasal verbs", "phrasal verb", "phrasal_verbs", "cum dong tu"]),
  F("level", "Cấp độ (A2/B1/B2/C1) *", ["level", "cap do", "cefr"]),
  F("topic_slug", "Chủ đề", ["topic", "topic slug", "topic_slug", "chu de"]),
  F("importance", "Mức quan trọng (1-3)", ["importance", "muc do quan trong", "muc quan trong"]),
];
export const QUESTION_FIELDS: FieldDef[] = [
  F("position", "Số thứ tự câu", ["no", "stt", "so cau", "cau", "number", "position"]),
  F("stem", "Nội dung câu hỏi *", ["question", "cau hoi", "stem", "de bai", "noi dung", "noi dung cau hoi"], { area: true }),
  F("kind", "Dạng câu hỏi", ["kind", "dang", "dang bai", "loai", "loai cau hoi", "question type", "type"]),
  F("difficulty", "Mức độ", ["difficulty", "muc do", "do kho", "level"]),
  F("optA", "Phương án A", ["a", "option a", "optiona", "phuong an a", "dap an a", "opt a"]),
  F("optB", "Phương án B", ["b", "option b", "optionb", "phuong an b", "dap an b", "opt b"]),
  F("optC", "Phương án C", ["c", "option c", "optionc", "phuong an c", "dap an c", "opt c"]),
  F("optD", "Phương án D", ["d", "option d", "optiond", "phuong an d", "dap an d", "opt d"]),
  F("correct", "Đáp án đúng", ["answer", "dap an", "correct", "correct answer", "dap an dung", "key", "ans"]),
  F("explanation", "Lời giải", ["explanation", "loi giai", "giai thich", "huong dan giai", "solution"], { area: true }),
  F("passage_title", "Tiêu đề đoạn văn", ["passage title", "tieu de doan van"]),
  F("passage_body", "Đoạn văn", ["passage", "doan van", "reading passage", "passage body"], { area: true }),
];
const EX = F("examples", "Ví dụ (mỗi dòng: câu tiếng Anh | nghĩa)", ["examples", "vi du", "example"], { area: true });
const A = (key: string, label: string, aliases: string[]) => F(key, label, aliases, { area: true });
export const LESSON_FIELDS: Record<"lesson_main" | "lesson_ext" | "lesson_hsa", FieldDef[]> = {
  lesson_main: [F("topic", "Chuyên đề (số 1-21 hoặc tên)", ["chuyen de", "so chuyen de", "stt", "topic", "position", "ten chuyen de"]),
    A("theory", "Lý thuyết", ["theory", "ly thuyet"]), A("formulas", "Công thức", ["formulas", "cong thuc"]), A("usage", "Cách sử dụng", ["usage", "cach su dung"]),
    A("signs", "Dấu hiệu nhận biết", ["signs", "dau hieu nhan biet", "dau hieu"]), A("special_cases", "Các trường hợp đặc biệt", ["special cases", "truong hop dac biet", "cac truong hop dac biet"]),
    A("common_errors", "Lỗi thường gặp", ["common errors", "loi thuong gap"]), A("exam_tips", "Mẹo làm bài thi", ["exam tips", "meo lam bai thi", "meo lam bai", "meo thi"]), EX],
  lesson_ext: [F("title", "Tên chuyên đề *", ["title", "ten chuyen de", "chuyen de", "tieu de", "ten bai"]), F("category", "Phân loại", ["category", "phan loai", "nhom"]),
    A("theory", "Lý thuyết", ["theory", "ly thuyet"]), A("formulas", "Công thức", ["formulas", "cong thuc"]), A("usage", "Cách sử dụng", ["usage", "cach su dung"]),
    A("signs", "Dấu hiệu nhận biết", ["signs", "dau hieu nhan biet", "dau hieu"]), A("special_cases", "Các trường hợp đặc biệt", ["special cases", "truong hop dac biet"]),
    A("common_errors", "Lỗi thường gặp", ["common errors", "loi thuong gap"]), A("exam_tips", "Mẹo làm bài thi", ["exam tips", "meo lam bai thi", "meo lam bai"]), EX],
  lesson_hsa: [F("title", "Tiêu đề bài *", ["title", "tieu de", "ten bai"]), A("explanation", "Giải thích", ["explanation", "giai thich", "ly thuyet"]),
    A("application", "Cách áp dụng", ["application", "cach ap dung"]), A("notes", "Lưu ý", ["notes", "luu y"]),
    A("common_errors", "Lỗi thường gặp", ["common errors", "loi thuong gap"]), A("tips", "Mẹo làm bài", ["tips", "meo lam bai", "meo"]), EX],
};
export function fieldsFor(kind: Kind, target: Target): FieldDef[] {
  if (kind === "vocab") return VOCAB_FIELDS;
  if (kind === "questions") return QUESTION_FIELDS;
  return LESSON_FIELDS[target as "lesson_main" | "lesson_ext" | "lesson_hsa"] ?? LESSON_FIELDS.lesson_main;
}

/** Gợi ý ánh xạ cột theo tiêu đề. Trả về key -> chỉ số cột (-1 nếu không có). */
export function guessMapping(headers: string[], fields: FieldDef[]): Record<string, number> {
  const H = headers.map(nk), used = new Set<number>(), m: Record<string, number> = {};
  for (const fd of fields) {
    let i = H.findIndex((h, k) => !used.has(k) && fd.aliases.some((a) => nk(a) === h));
    if (i < 0) i = H.findIndex((h, k) => !used.has(k) && fd.aliases.some((a) => a.length >= 5 && h.includes(nk(a))));
    m[fd.key] = i; if (i >= 0) used.add(i);
  }
  return m;
}
export function mappingScore(headers: string[], fields: FieldDef[]) { return Object.values(guessMapping(headers, fields)).filter((v) => v >= 0).length; }

// ---------- chuẩn hóa giá trị ----------
const POS: Record<string, string> = { n: "noun", noun: "noun", "danh tu": "noun", v: "verb", verb: "verb", "dong tu": "verb", adj: "adjective", adjective: "adjective", "tinh tu": "adjective",
  adv: "adverb", adverb: "adverb", "trang tu": "adverb", prep: "preposition", preposition: "preposition", "gioi tu": "preposition", conj: "conjunction", conjunction: "conjunction", "lien tu": "conjunction",
  pron: "pronoun", pronoun: "pronoun", "dai tu": "pronoun", det: "determiner", determiner: "determiner", interj: "interjection", interjection: "interjection", "than tu": "interjection", phrase: "phrase", "cum tu": "phrase" };
export const POS_LIST = [...new Set(Object.values(POS))];
const KIND: Record<string, string> = { mcq: "mcq", "trac nghiem": "mcq", fill: "fill", "dien tu": "fill", "dien khuyet": "fill", rewrite: "rewrite", "viet lai cau": "rewrite", "viet lai": "rewrite",
  error: "error", "tim loi sai": "error", "loi sai": "error", synonym: "synonym", "dong nghia": "synonym", antonym: "antonym", "trai nghia": "antonym", "word form": "word_form", word_form: "word_form", "dang tu": "word_form",
  "sentence completion": "sentence_completion", sentence_completion: "sentence_completion", "hoan thanh cau": "sentence_completion", cloze: "cloze", "doc dien khuyet": "cloze", reading: "reading", "doc hieu": "reading",
  structure: "structure", "cau truc cau": "structure", phrase: "phrase", "cum tu": "phrase", main_idea: "main_idea", "main idea": "main_idea", "y chinh": "main_idea", detail: "detail", "thong tin chi tiet": "detail",
  inference: "inference", "suy luan": "inference", context_meaning: "context_meaning", "context meaning": "context_meaning", "doan nghia tu": "context_meaning" };
export const KIND_LIST = [...new Set(Object.values(KIND))];
const DIFF: Record<string, string> = { basic: "basic", easy: "basic", "co ban": "basic", de: "basic", medium: "medium", "trung binh": "medium", advanced: "advanced", hard: "advanced", "nang cao": "advanced", kho: "advanced" };

export const splitList = (s: string) => (/[;|\n]/.test(s) ? s.split(/[;|\n]/) : s.split(",")).map((x) => x.trim()).filter(Boolean);
export const optKeys = ["optA", "optB", "optC", "optD"] as const;

export function normalizeRec(kind: Kind, f0: Record<string, string>): Record<string, string> {
  const f = { ...f0 };
  for (const k of Object.keys(f)) f[k] = (f[k] ?? "").replace(/\r/g, "").trim();
  if (kind === "vocab") {
    const lv = f.level.toUpperCase().replace(/\s/g, ""); f.level = ["A2", "B1", "B2", "C1"].includes(lv) ? lv : f.level;
    if (f.pos) f.pos = POS[nk(f.pos.replace(/\./g, ""))] ?? f.pos;
    const imp = nk(f.importance);
    if (imp) f.importance = ({ cao: "3", high: "3", "trung binh": "2", medium: "2", thap: "1", low: "1", "mo rong": "1" } as Record<string, string>)[imp] ?? f.importance;
  } else if (kind === "questions") {
    if (f.kind) f.kind = KIND[nk(f.kind)] ?? f.kind;
    if (f.difficulty) f.difficulty = DIFF[nk(f.difficulty)] ?? f.difficulty;
    const opts = optKeys.map((k) => f[k]);
    const n = opts.filter(Boolean).length;
    if (n >= 2) {
      const raw = f.correct;
      const letter = raw.match(/^\(?([A-Da-d])\)?[.):]?(\s|$)/);
      if (letter) f.correct = letter[1].toUpperCase();
      else if (raw) { const i = opts.findIndex((o) => o && nk(o) === nk(raw)); if (i >= 0) f.correct = "ABCD"[i]; }
    } else if (!f.answer_text && f.correct) { f.answer_text = f.correct; f.correct = ""; }
    if (!f.kind) f.kind = n >= 2 ? "mcq" : /viết lại|begin with|rewrite/i.test(f.stem ?? "") ? "rewrite" : "fill";
  }
  return f;
}

export function recsFromTable(kind: Kind, fields: FieldDef[], rows: string[][], mapping: Record<string, number>): Rec[] {
  return rows.filter((r) => r.some((c) => c)).map((r, i) => {
    const f: Record<string, string> = {};
    fields.forEach((fd) => { f[fd.key] = mapping[fd.key] >= 0 ? (r[mapping[fd.key]] ?? "") : ""; });
    if (kind === "questions" && !f.position) f.position = String(i + 1);
    return { id: i, f: normalizeRec(kind, f), issues: [], warn: [], dup: "none" as const, skip: false };
  });
}
