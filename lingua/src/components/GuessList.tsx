import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { SELECT_Q, sortOpts } from "../lib/questions";
import { KIND_VI, type Q } from "../lib/grammar";

type G = { question_id: string; is_correct: boolean | null; selected_option_id: string | null; answer_text: string | null };

/** Danh sách ôn tập các câu đã bấm "Đoán" (lưu bất kể đúng hay sai). Không ảnh hưởng điểm. */
export default function GuessList({ module, onPractice, refreshKey }: { module: "thpt" | "hsa"; onPractice: (qs: Q[]) => void; refreshKey?: number }) {
  const [qs, setQs] = useState<Q[] | null>(null);
  const [g, setG] = useState<Record<string, G>>({});
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.rpc("guess_list", { p_module: module });
      const rows = (data as G[]) ?? [];
      setG(Object.fromEntries(rows.map((r) => [r.question_id, r])));
      if (!rows.length) { setQs([]); return; }
      const { data: q } = await supabase.from("questions").select(SELECT_Q).in("id", rows.map((r) => r.question_id));
      setQs(sortOpts((q as Q[]) ?? []));
    })();
  }, [module, refreshKey]);

  if (!qs) return null;
  return (
    <section className="space-y-2">
      <h3 className="font-semibold">Câu đã đánh dấu Đoán ({qs.length})</h3>
      {qs.length === 0 ? <div className="card text-sm text-muted">Chưa có câu nào. Khi bạn bấm “Đoán” ở một câu và nộp bài, câu đó được lưu ở đây dù đúng hay sai.</div> : (
        <>
          <button className="btn-ghost w-full" onClick={() => onPractice(qs)}>Luyện lại các câu Đoán</button>
          <ul className="space-y-2">
            {qs.map((q) => {
              const r = g[q.id];
              const mine = q.question_options.find((o) => o.id === r?.selected_option_id);
              const ok = q.question_options.find((o) => o.is_correct);
              return (
                <li key={q.id} className="card p-3 text-sm">
                  <button className="flex w-full items-start gap-2 text-left" onClick={() => setOpen(open === q.id ? null : q.id)}>
                    <span className="min-w-0 flex-1 line-clamp-2">{q.stem}</span>
                    <span className={`shrink-0 ${r?.is_correct === null ? "text-muted" : r?.is_correct ? "text-brand" : "text-red-600 dark:text-red-400"}`}>{r?.is_correct === null ? "Chưa có đáp án" : r?.is_correct ? "Đúng" : "Sai"}</span>
                  </button>
                  {open === q.id && (
                    <div className="mt-2 space-y-1">
                      <div className="text-xs text-muted">{KIND_VI[q.kind] ?? q.kind}</div>
                      <div className="whitespace-pre-wrap">{q.stem}</div>
                      <div>Bạn đã chọn: {mine ? `${mine.label}. ${mine.body}` : r?.answer_text || "(bỏ trống)"}</div>
                      {r?.is_correct !== null && <div>Đáp án đúng: {ok ? `${ok.label}. ${ok.body}` : q.answer_text?.split("|").join("  /  ")}</div>}
                      {q.explanation_vi ? <div className="whitespace-pre-wrap rounded-lg bg-line/40 p-2">{q.explanation_vi}</div> : <div className="text-muted">Chưa có lời giải.</div>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
