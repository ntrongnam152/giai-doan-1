export type Example = { en: string; vi: string };
export type Lesson = {
  theory: string | null; formulas: string | null; usage: string | null; signs: string | null;
  special_cases: string | null; common_errors: string | null; exam_tips: string | null; examples: Example[];
};
export const EMPTY_LESSON: Lesson = { theory: null, formulas: null, usage: null, signs: null, special_cases: null, common_errors: null, exam_tips: null, examples: [] };
export const FIELDS: [keyof Omit<Lesson, "examples">, string][] = [
  ["theory", "Lý thuyết"], ["formulas", "Công thức"], ["usage", "Cách sử dụng"], ["signs", "Dấu hiệu nhận biết"],
  ["special_cases", "Các trường hợp đặc biệt"], ["common_errors", "Lỗi thường gặp"], ["exam_tips", "Mẹo làm bài thi"],
];
export type Option = { id: string; label: string; body: string; is_correct: boolean };
export type Q = {
  id: string; kind: string; difficulty: "basic" | "medium" | "advanced"; stem: string; answer_text: string | null;
  explanation_vi: string | null; has_official_answer: boolean; question_options: Option[];
  passage_id?: string | null; passages?: { title: string | null; body: string } | null; exam_position?: number | null;
};
export const LEVEL_VI: Record<string, string> = { basic: "Cơ bản", medium: "Trung bình", advanced: "Nâng cao" };
export const KIND_VI: Record<string, string> = {
  mcq: "Trắc nghiệm", fill: "Điền từ", rewrite: "Viết lại câu", error: "Tìm lỗi sai", synonym: "Đồng nghĩa", antonym: "Trái nghĩa",
  word_form: "Dạng từ", sentence_completion: "Hoàn thành câu", cloze: "Đọc điền khuyết (Cloze)", reading: "Đọc hiểu",
  structure: "Cấu trúc câu", phrase: "Cụm từ", main_idea: "Ý chính", detail: "Thông tin chi tiết", inference: "Suy luận", context_meaning: "Đoán nghĩa từ",
};

export type Progress = { scope: "main" | "ext"; topic_id: string; total_q: number; correct_q: number; lesson_read: boolean };
export function pct(p?: Progress) {
  if (!p) return 0;
  if (p.total_q === 0) return p.lesson_read ? 100 : 0;
  return Math.round((p.lesson_read ? 30 : 0) + (70 * Math.min(p.correct_q, p.total_q)) / p.total_q);
}

export const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/[.!?]+$/, "").trim();
export const isTextCorrect = (input: string, answer: string) => answer.split("|").some((a) => norm(a) === norm(input));

export const parseExamples = (t: string): Example[] =>
  t.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const [en, ...rest] = l.split("|");
    return { en: en.trim(), vi: rest.join("|").trim() };
  });
export const examplesToText = (e: Example[]) => e.map((x) => `${x.en} | ${x.vi}`).join("\n");

export function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
