import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { KIND_VI } from "../lib/grammar";

type Res = { id: string; score: number | null; max_score: number | null; correct_count: number | null; total_count: number | null; submitted_at: string; mock_exams: { title: string } | null };
type KindStat = { kind: string; answered: number; correct: number };
type RevRow = {
  is_correct: boolean | null; is_guess: boolean; answer_text: string | null; selected_option_id: string | null;
  questions: { stem: string; answer_text: string | null; explanation_vi: string | null; exam_position: number | null;
    question_options: { id: string; label: string; body: string; is_correct: boolean }[] } | null;
};
const fmt = (s: string) => new Date(s).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const pctOf = (r: Res) => (r.max_score && r.max_score > 0 ? ((r.score ?? 0) / r.max_score) * 100 : 0);

/** Thống kê + lịch sử làm bài của một module. scope: bài tập luyện (không gắn đề) hoặc đề thi. */
export default function ModuleResults({ module, scope }: { module: "thpt" | "hsa" | "grammar"; scope: "practice" | "exam" }) {
  const [rows, setRows] = useState<Res[] | null>(null);
  const [kinds, setKinds] = useState<KindStat[]>([]);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let q = supabase.from("exam_results").select("id,score,max_score,correct_count,total_count,submitted_at,mock_exams(title)")
      .eq("module", module).not("submitted_at", "is", null).order("submitted_at", { ascending: false }).limit(50);
    q = scope === "practice" ? q.is("exam_id", null) : q.not("exam_id", "is", null);
    q.then(({ data }) => setRows((data ?? []) as unknown as Res[]));
    supabase.rpc("module_stats", { p_module: module }).then(({ data }) => setKinds((data as KindStat[]) ?? []));
  }, [module, scope]);

  if (!rows) return null;
  const avg = rows.length ? rows.reduce((s, r) => s + pctOf(r), 0) / rows.length : 0;
  const best = rows.length ? Math.max(...rows.map(pctOf)) : 0;
  const weak = [...kinds].sort((a, b) => a.correct / a.answered - b.correct / b.answered);

  return (
    <section className="space-y-3 pt-2">
      <h3 className="font-semibold">Kết quả và lịch sử</h3>
      {rows.length === 0 ? <div className="card text-sm text-muted">Chưa có bài nào được nộp.</div> : (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[["Số lần làm", rows.length], ["Trung bình", `${avg.toFixed(0)}%`], ["Cao nhất", `${best.toFixed(0)}%`]].map(([l, n]) => (
              <div key={l as string} className="card p-3"><div className="text-xl font-bold">{n}</div><div className="text-xs text-muted">{l}</div></div>
            ))}
          </div>
          {weak.length > 0 && (
            <div className="card space-y-1 text-sm">
              <div className="font-semibold">Tỷ lệ đúng theo dạng câu (thấp nhất trước)</div>
              {weak.map((k) => {
                const p = Math.round((k.correct / k.answered) * 100);
                return <div key={k.kind} className="flex justify-between"><span>{KIND_VI[k.kind] ?? k.kind}</span><span className={p < 60 ? "text-flame" : "text-muted"}>{p}% ({k.correct}/{k.answered}){p < 60 ? " • cần cải thiện" : ""}</span></div>;
              })}
            </div>
          )}
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.id} className="card flex items-center gap-2 p-3 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{r.mock_exams?.title ?? "Bài tập luyện"}</div>
                  <div className="text-xs text-muted">{fmt(r.submitted_at)} • {r.correct_count}/{r.total_count} câu đúng</div>
                </div>
                <span className="font-semibold">{r.max_score ? `${r.score}/${r.max_score}` : "–"}</span>
                <button className="btn-ghost min-h-[36px] px-3" onClick={() => setOpen(r.id)}>Xem lại</button>
              </li>
            ))}
          </ul>
        </>
      )}
      {open && <Review id={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function Review({ id, onClose }: { id: string; onClose: () => void }) {
  const [rows, setRows] = useState<RevRow[] | null>(null);
  useEffect(() => {
    supabase.from("user_answers")
      .select("is_correct,is_guess,answer_text,selected_option_id,questions(stem,answer_text,explanation_vi,exam_position,question_options(id,label,body,is_correct))")
      .eq("result_id", id).order("created_at")
      .then(({ data }) => {
        const r = (data ?? []) as unknown as RevRow[];
        setRows(r.sort((a, b) => (a.questions?.exam_position ?? 0) - (b.questions?.exam_position ?? 0)));
      });
  }, [id]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center" onClick={onClose} role="dialog" aria-modal="true">
      <div className="max-h-[92%] w-full max-w-2xl space-y-2 overflow-y-auto rounded-t-2xl bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] md:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><h3 className="text-lg font-semibold">Xem lại bài làm</h3><button className="p-2" onClick={onClose} aria-label="Đóng">✕</button></div>
        {!rows && <p className="text-sm text-muted">Đang tải…</p>}
        {rows?.map((a, n) => {
          const q = a.questions; if (!q) return null;
          const ok = q.question_options.find((o) => o.is_correct);
          const mine = q.question_options.find((o) => o.id === a.selected_option_id);
          return (
            <div key={n} className="card space-y-1 text-sm">
              <div className="flex gap-2"><b>Câu {n + 1}</b>
                <span className={a.is_correct === null ? "text-muted" : a.is_correct ? "text-brand" : "text-red-600 dark:text-red-400"}>{a.is_correct === null ? "Chưa có đáp án" : a.is_correct ? "Đúng" : "Sai"}</span>
                {a.is_guess && <span className="rounded-full border border-line px-2 text-xs">Đoán</span>}</div>
              <div className="whitespace-pre-wrap">{q.stem}</div>
              <div>Bạn chọn: {mine ? `${mine.label}. ${mine.body}` : a.answer_text || "(bỏ trống)"}</div>
              {a.is_correct !== null && <div>Đáp án đúng: {ok ? `${ok.label}. ${ok.body}` : q.answer_text?.split("|").join("  /  ")}</div>}
              {q.explanation_vi ? <div className="whitespace-pre-wrap rounded-lg bg-line/40 p-2">{q.explanation_vi}</div> : <div className="text-muted">Chưa có lời giải.</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
