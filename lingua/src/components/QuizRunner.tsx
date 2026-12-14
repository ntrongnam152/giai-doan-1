import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { supabase } from "../lib/supabase";
import { isTextCorrect, KIND_VI, type Q } from "../lib/grammar";

type Ans = { opt?: string; text?: string };
type Done = { correct: number; graded: number; res: Record<string, boolean | null>; auto: boolean };
export type Section = { title: string; start: number; end: number };

export function gradeQ(q: Q, a?: Ans): boolean | null {
  const opts = q.question_options ?? [];
  if (opts.length > 0) {
    const ok = opts.find((o) => o.is_correct);
    return ok ? a?.opt === ok.id : null;
  }
  if (!q.answer_text) return null;
  return isTextCorrect(a?.text ?? "", q.answer_text);
}

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/**
 * Bộ làm bài dùng chung (ngữ pháp, THPT, HSA).
 * - Nút "Đoán": đánh dấu câu đang đoán, bật/tắt tự do trước khi nộp, KHÔNG đổi điểm.
 * - timerSeconds: có thì đếm ngược và tự nộp khi hết giờ; không có thì không giới hạn thời gian.
 * - maxScore: có thì quy điểm theo thang đã cấu hình; không có thì hiển thị số câu đúng.
 */
export default function QuizRunner({ questions, module, examId, timerSeconds, maxScore, sections, onExit }: {
  questions: Q[]; module: "grammar" | "vocab" | "thpt" | "hsa"; examId?: string;
  timerSeconds?: number | null; maxScore?: number | null; sections?: Section[]; onExit: () => void;
}) {
  const { session } = useAuth();
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<Record<string, Ans>>({});
  const [guess, setGuess] = useState<Record<string, boolean>>({});
  const [done, setDone] = useState<Done | null>(null);
  const [scoreText, setScoreText] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(timerSeconds ?? null);
  const deadline = useRef(timerSeconds ? Date.now() + timerSeconds * 1000 : 0);
  const submitted = useRef(false);
  const submitRef = useRef<(auto?: boolean) => void>(() => {});
  const q = questions[i];
  const answered = (x: Q) => !!(ans[x.id]?.opt || ans[x.id]?.text?.trim());
  const unanswered = questions.map((x, n) => (answered(x) ? -1 : n)).filter((n) => n >= 0);
  const setA = (p: Ans) => setAns({ ...ans, [q.id]: { ...ans[q.id], ...p } });

  async function submit(auto = false) {
    if (submitted.current) return;
    if (!auto && unanswered.length > 0 && !confirm(`Còn ${unanswered.length} câu chưa trả lời. Vẫn nộp bài?`)) return;
    submitted.current = true;
    const res: Record<string, boolean | null> = {};
    let correct = 0, graded = 0;
    questions.forEach((x) => {
      const g = gradeQ(x, ans[x.id]);
      res[x.id] = g;
      if (g !== null) { graded++; if (g) correct++; }
    });
    const scaled = maxScore && graded > 0 ? Math.round((correct / graded) * maxScore * 100) / 100 : correct;
    setScoreText(maxScore ? `${scaled}/${maxScore} điểm` : `${correct}/${graded} câu đúng`);
    setDone({ correct, graded, res, auto });
    if (!session) return;
    const { data, error } = await supabase.from("exam_results").insert({
      exam_id: examId ?? null, module, score: scaled, max_score: maxScore ?? graded, correct_count: correct,
      total_count: questions.length, submitted_at: new Date().toISOString(),
    }).select("id").single();
    if (error || !data) { setNote("Đã chấm điểm nhưng chưa lưu được kết quả."); return; }
    const rows = questions.map((x) => ({
      result_id: data.id, question_id: x.id, selected_option_id: ans[x.id]?.opt ?? null, answer_text: ans[x.id]?.text ?? null,
      is_correct: res[x.id], is_guess: !!guess[x.id], flagged: !!guess[x.id],
    }));
    const { error: e2 } = await supabase.from("user_answers").insert(rows);
    await supabase.rpc("log_activity", { p_activity: "quiz_done", p_ref: data.id });
    setNote(e2 ? "Đã chấm điểm nhưng chưa lưu được câu trả lời." : "Đã lưu kết quả và các câu sai vào tài khoản.");
  }
  submitRef.current = submit;

  useEffect(() => {
    if (!timerSeconds || done) return;
    const id = setInterval(() => {
      const s = Math.max(0, Math.round((deadline.current - Date.now()) / 1000));
      setLeft(s);
      if (s <= 0) { clearInterval(id); submitRef.current(true); }
    }, 1000);
    return () => clearInterval(id);
  }, [timerSeconds, done]);

  if (done) {
    return (
      <div className="space-y-3">
        <div className="card">
          <div className="text-lg font-semibold">Kết quả: {scoreText}</div>
          <div className="text-sm text-muted">{done.correct}/{done.graded} câu đúng</div>
          {done.auto && <p className="mt-1 text-sm text-flame">Hết giờ, bài đã được nộp tự động.</p>}
          {done.graded < questions.length && <p className="text-sm text-muted">{questions.length - done.graded} câu chưa có đáp án nên không tính điểm.</p>}
          {note && <p className="mt-1 text-sm text-muted" role="status">{note}</p>}
        </div>
        {questions.map((x, n) => {
          const g = done.res[x.id];
          const okOpt = x.question_options.find((o) => o.is_correct);
          const mine = x.question_options.find((o) => o.id === ans[x.id]?.opt);
          return (
            <div key={x.id} className="card space-y-1 text-sm">
              <div className="flex items-center gap-2">
                <b>Câu {n + 1}</b>
                <span className={g === null ? "text-muted" : g ? "text-brand" : "text-red-600 dark:text-red-400"}>{g === null ? "Chưa có đáp án" : g ? "Đúng" : "Sai"}</span>
                {guess[x.id] && <span className="rounded-full border border-line px-2 text-xs">Đoán</span>}
              </div>
              <div className="whitespace-pre-wrap">{x.stem}</div>
              <div>Bạn chọn: {mine ? `${mine.label}. ${mine.body}` : ans[x.id]?.text || "(bỏ trống)"}</div>
              {g !== null && <div>Đáp án đúng: {okOpt ? `${okOpt.label}. ${okOpt.body}` : x.answer_text?.split("|").join("  /  ")}</div>}
              {x.explanation_vi ? <div className="whitespace-pre-wrap rounded-lg bg-line/40 p-2">{x.explanation_vi}</div> : <div className="text-muted">Chưa có lời giải cho câu này.</div>}
            </div>
          );
        })}
        <button className="btn-primary w-full" onClick={onExit}>Quay lại</button>
      </div>
    );
  }

  const hasOpts = q.question_options.length > 0;
  const section = sections?.find((s) => i + 1 >= s.start && i + 1 <= s.end);
  return (
    <div className="space-y-3">
      {left !== null && (
        <div className={`sticky top-0 z-10 -mx-1 flex items-center justify-between rounded-lg border bg-surface px-3 py-2 text-sm font-semibold ${left <= 300 ? "border-red-500 text-red-600 dark:text-red-400" : "border-line"}`}>
          <span>Thời gian còn lại</span><span className="tabular-nums" role="timer">{mmss(left)}</span>
        </div>
      )}
      <div className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Danh sách câu hỏi">
        {questions.map((x, n) => (
          <button key={x.id} onClick={() => setI(n)} aria-label={`Câu ${n + 1}${guess[x.id] ? ", đang đoán" : ""}`}
            className={`h-9 min-w-[36px] rounded-md border text-sm ${n === i ? "border-brand bg-brand text-brand-ink" : guess[x.id] ? "border-flame bg-flame/15" : answered(x) ? "border-brand/50 bg-brand/10" : "border-line"}`}>{n + 1}</button>
        ))}
      </div>
      <div className="flex items-center justify-between text-xs text-muted">
        <span>Chưa trả lời: {unanswered.length} câu</span>
        {unanswered.length > 0 && (
          <button className="underline" onClick={() => setI(unanswered.find((n) => n > i) ?? unanswered[0])}>Đến câu chưa làm</button>
        )}
      </div>
      {section && <div className="text-sm font-semibold text-brand">{section.title}</div>}
      {q.passages && (
        <details open className="card text-sm">
          <summary className="cursor-pointer font-semibold">{q.passages.title ?? "Đoạn văn"}</summary>
          <div className="mt-2 max-h-64 overflow-y-auto whitespace-pre-wrap leading-relaxed">{q.passages.body}</div>
        </details>
      )}
      <div className="card space-y-3">
        <div className="flex items-center gap-2">
          <b>Câu {i + 1}/{questions.length}</b>
          <button onClick={() => setGuess({ ...guess, [q.id]: !guess[q.id] })} aria-pressed={!!guess[q.id]}
            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${guess[q.id] ? "border-flame bg-flame/15 text-flame" : "border-line text-muted"}`}>Đoán</button>
          <span className="ml-auto text-xs text-muted">{KIND_VI[q.kind] ?? q.kind}</span>
        </div>
        <div className="whitespace-pre-wrap">{q.stem}</div>
        {hasOpts ? (
          <div className="space-y-2">
            {q.question_options.map((o) => (
              <label key={o.id} className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 ${ans[q.id]?.opt === o.id ? "border-brand bg-brand/10" : "border-line"}`}>
                <input type="radio" name={q.id} checked={ans[q.id]?.opt === o.id} onChange={() => setA({ opt: o.id })} />
                <span><b>{o.label}.</b> {o.body}</span>
              </label>
            ))}
          </div>
        ) : q.kind === "rewrite" ? (
          <textarea className="input min-h-[96px] py-2" placeholder="Nhập câu viết lại" value={ans[q.id]?.text ?? ""} onChange={(e) => setA({ text: e.target.value })} />
        ) : (
          <input className="input" placeholder="Nhập đáp án" value={ans[q.id]?.text ?? ""} onChange={(e) => setA({ text: e.target.value })} autoCapitalize="none" autoCorrect="off" />
        )}
      </div>
      <div className="flex gap-2">
        <button className="btn-ghost flex-1" disabled={i === 0} onClick={() => setI(i - 1)}>Câu trước</button>
        <button className="btn-ghost flex-1" disabled={i === questions.length - 1} onClick={() => setI(i + 1)}>Câu sau</button>
      </div>
      <button className="btn-primary w-full" onClick={() => submit()}>Nộp bài</button>
      <button className="w-full text-sm text-muted underline" onClick={() => confirm("Thoát và bỏ bài đang làm?") && onExit()}>Thoát</button>
    </div>
  );
}
