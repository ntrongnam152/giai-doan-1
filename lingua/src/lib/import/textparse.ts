import { nk, optKeys, type Rec } from "./model";

const qStart = /^\s*(?:câu|cau|question|q)\s*(\d{1,3})\s*[.:)\-–]?\s*(.*)$/i;
const numStart = /^\s*(\d{1,3})\s*[.)]\s+(.+)$/;
const optLine = /^\s*\(?([A-Da-d])[.)]\s*(.*)$/;
const ansLine = /^\s*(?:đáp án|dap an|đ\/a|answer|ans|key|correct answer)(?:\s*đúng)?\s*[:\-–]\s*(.*)$/i;
const expLine = /^\s*(?:giải thích|lời giải|hướng dẫn giải|giai thich|loi giai|explanation|solution)\s*[:\-–]?\s*(.*)$/i;
const keyHeader = /^\s*(?:bảng\s+|bang\s+)?(?:đáp án|dap an|answer key|answers|key)\s*:?\s*$/i;
const passOpen = /^\s*\[PASSAGE(?:\s*:?\s*(.*?))?\]\s*$/i;
const passClose = /^\s*\[(?:\/PASSAGE|END PASSAGE|NO PASSAGE)\]\s*$/i;

function splitInlineOptions(line: string): { label: string; body: string }[] | null {
  const re = /(?:^|\s)\(?([A-D])[.)]\s+/g;
  const hits: { label: string; start: number; end: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) hits.push({ label: m[1], start: m.index, end: re.lastIndex });
  if (hits.length < 2 || hits[0].label !== "A") return null;
  return hits.map((h, i) => ({ label: h.label, body: line.slice(h.end, i + 1 < hits.length ? hits[i + 1].start : undefined).trim() }));
}

type Q = { num: number | null; stem: string; opts: Record<string, string>; lastOpt: string; correct: string; answer_text: string; exp: string; passage_title: string; passage_body: string; mode: "stem" | "opts" | "exp" | "ans" };

/** Đọc câu hỏi từ văn bản (PDF, DOCX, TXT). Không đoán nội dung thiếu. */
export function parseQuestionLines(lines: string[]): { recs: Rec[]; ignored: number; notes: string[] } {
  const qs: Q[] = [];
  const key: Record<number, string> = {};
  let cur: Q | null = null, keyMode = false, ignored = 0;
  let passTitle = "", passBody = "", inPassage = false, activePass: { t: string; b: string } | null = null;
  const notes: string[] = [];

  for (const line of lines) {
    if (inPassage) {
      if (passClose.test(line)) { inPassage = false; activePass = { t: passTitle, b: passBody.trim() }; }
      else passBody += (passBody ? "\n" : "") + line;
      continue;
    }
    const po = line.match(passOpen);
    if (po) { inPassage = true; passTitle = po[1] ?? ""; passBody = ""; keyMode = false; continue; }
    if (passClose.test(line)) { activePass = null; continue; }
    if (keyHeader.test(line)) { keyMode = true; cur = null; continue; }
    if (keyMode) {
      const pairs = [...line.matchAll(/(\d{1,3})\s*[.\-:)–]?\s*([A-Da-d])(?![A-Za-z])/g)];
      if (pairs.length) { pairs.forEach((p) => { key[Number(p[1])] = p[2].toUpperCase(); }); continue; }
      if (!qStart.test(line)) { ignored++; continue; }
      keyMode = false;
    }
    let start: RegExpMatchArray | null = line.match(qStart);
    if (!start) {
      const n = line.match(numStart);
      const last = qs.length ? qs[qs.length - 1].num : null;
      if (n && (qs.length === 0 ? Number(n[1]) === 1 : last !== null && Number(n[1]) === last + 1)) start = n;
    }
    if (start) {
      cur = { num: Number(start[1]), stem: start[2] ?? "", opts: {}, lastOpt: "", correct: "", answer_text: "", exp: "", passage_title: activePass?.t ?? "", passage_body: activePass?.b ?? "", mode: "stem" };
      qs.push(cur);
      continue;
    }
    if (!cur) { ignored++; continue; }
    const ex = line.match(expLine);
    if (ex && cur.mode !== "exp") { cur.mode = "exp"; cur.exp = ex[1]; continue; }
    const an = line.match(ansLine);
    if (an && cur.mode !== "exp") {
      const v = an[1].trim();
      const L = v.match(/^\(?([A-Da-d])\)?(?:[.):]|\s|$)/);
      if (L) cur.correct = L[1].toUpperCase(); else cur.answer_text = v;
      cur.mode = "ans"; continue;
    }
    if (cur.mode === "stem" || cur.mode === "opts") {
      const inl = splitInlineOptions(line);
      if (inl) { inl.forEach((o) => { cur!.opts[o.label] = o.body; }); cur.lastOpt = inl[inl.length - 1].label; cur.mode = "opts"; continue; }
      const o = line.match(optLine);
      if (o) { cur.lastOpt = o[1].toUpperCase(); cur.opts[cur.lastOpt] = o[2]; cur.mode = "opts"; continue; }
      if (cur.mode === "opts" && cur.lastOpt) cur.opts[cur.lastOpt] += " " + line; else cur.stem += (cur.stem ? "\n" : "") + line;
    } else if (cur.mode === "exp") cur.exp += (cur.exp ? "\n" : "") + line;
    else cur.answer_text += " " + line;
  }
  if (inPassage) notes.push("Có [PASSAGE] mở nhưng không có [/PASSAGE] đóng. Đoạn văn đó không được nhập.");
  if (Object.keys(key).length) notes.push(`Đã đọc bảng đáp án cuối đề (${Object.keys(key).length} câu).`);

  const recs: Rec[] = qs.map((q, i) => {
    const f: Record<string, string> = { position: String(q.num ?? i + 1), stem: q.stem.trim(), kind: "", difficulty: "", correct: q.correct, answer_text: q.answer_text.trim(), explanation: q.exp.trim(), passage_title: q.passage_title, passage_body: q.passage_body };
    optKeys.forEach((k, j) => { f[k] = (q.opts["ABCD"[j]] ?? "").trim(); });
    const warn: string[] = [];
    const fromKey = q.num !== null ? key[q.num] : undefined;
    if (fromKey) { if (f.correct && f.correct !== fromKey) warn.push(`Đáp án ngay dưới câu (${f.correct}) khác bảng đáp án cuối đề (${fromKey}). Đang dùng đáp án ngay dưới câu, hãy kiểm tra.`); else f.correct = fromKey; }
    return { id: i, f, issues: [], warn, dup: "none" as const, skip: false };
  });
  return { recs, ignored, notes };
}

// ---------- bài học ----------
const LABELS: [string, string][] = [["ly thuyet", "theory"], ["cong thuc", "formulas"], ["cach su dung", "usage"], ["cach dung", "usage"], ["dau hieu nhan biet", "signs"], ["dau hieu", "signs"],
  ["cac truong hop dac biet", "special_cases"], ["truong hop dac biet", "special_cases"], ["loi thuong gap", "common_errors"], ["meo lam bai thi", "exam_tips"], ["meo lam bai", "exam_tips"],
  ["giai thich", "explanation"], ["cach ap dung", "application"], ["luu y", "notes"], ["vi du", "examples"], ["phan loai", "category"], ["tieu de", "title"], ["ten bai", "title"]];
const RENAME: Record<string, Record<string, string>> = {
  lesson_hsa: { exam_tips: "tips", theory: "explanation" },
  lesson_main: {}, lesson_ext: {},
};
function labelOf(line: string): { key: string; rest: string } | null {
  const i = line.indexOf(":");
  const left = nk(i >= 0 ? line.slice(0, i) : line);
  const hit = LABELS.find(([a]) => a === left);
  if (!hit) return null;
  return { key: hit[1], rest: i >= 0 ? line.slice(i + 1).trim() : "" };
}

/** Đọc bài học theo nhãn mục (Lý thuyết:, Công thức:, ...). Dòng "# Tên bài" bắt đầu một bài mới. */
export function parseLessonLines(lines: string[], target: "lesson_main" | "lesson_ext" | "lesson_hsa", fallbackTitle: string): Rec[] {
  type Block = { title: string; sec: Record<string, string> };
  const blocks: Block[] = [];
  let cur = null as Block | null, key = "", pre: string[] = [];
  const rename = (k: string) => RENAME[target][k] ?? k;
  const open = (title: string) => { cur = { title, sec: {} }; blocks.push(cur); key = ""; };
  for (const line of lines) {
    if (/^#\s+/.test(line)) { open(line.replace(/^#\s+/, "").trim()); continue; }
    const lb = labelOf(line);
    if (lb) {
      if (!cur) open(pre.shift() ?? fallbackTitle);
      if (lb.key === "title") { cur!.title = lb.rest || cur!.title; key = ""; continue; }
      key = rename(lb.key); cur!.sec[key] = (cur!.sec[key] ? cur!.sec[key] + "\n" : "") + lb.rest; continue;
    }
    if (!cur) { pre.push(line); continue; }
    if (key) cur.sec[key] += (cur.sec[key] ? "\n" : "") + line;
    else { const k = target === "lesson_hsa" ? "explanation" : "theory"; cur.sec[k] = (cur.sec[k] ? cur.sec[k] + "\n" : "") + line; }
  }
  return blocks.map((b, i) => ({ id: i, f: { title: b.title, topic: b.title, ...Object.fromEntries(Object.entries(b.sec).map(([k, v]) => [k, v.trim()])) }, issues: [], warn: [], dup: "none" as const, skip: false }));
}

export function detectKindFromLines(lines: string[]): "questions" | "lesson" | null {
  let q = 0, l = 0;
  for (const x of lines) { if (qStart.test(x)) q++; if (labelOf(x)) l++; }
  if (q >= 2 && q >= l) return "questions";
  if (l >= 2) return "lesson";
  return null;
}
