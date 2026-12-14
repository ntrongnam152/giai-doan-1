import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import QuizRunner from "./QuizRunner";
import ModuleResults from "./ModuleResults";
import GuessList from "./GuessList";
import { KIND_VI, LEVEL_VI, shuffle, type Q } from "../lib/grammar";
import { SELECT_Q, sortOpts } from "../lib/questions";

/** Bài tập luyện (không gắn đề) cho module thpt hoặc hsa. */
export default function PracticePanel({ module, emptyText, allKindsLabel }: { module: "thpt" | "hsa"; emptyText: string; allKindsLabel: string }) {
  const [pool, setPool] = useState<Q[] | null>(null);
  const [kind, setKind] = useState("");
  const [level, setLevel] = useState("");
  const [count, setCount] = useState(10);
  const [run, setRun] = useState<Q[] | null>(null);
  const [wrongN, setWrongN] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    supabase.from("questions").select(SELECT_Q).eq("module", module).is("exam_id", null)
      .then(({ data }) => setPool(sortOpts((data as Q[]) ?? [])));
    supabase.rpc("wrong_question_ids", { p_module: module }).then(({ data }) => setWrongN(((data as unknown[]) ?? []).length));
  }, [module, version]);

  const kinds = useMemo(() => [...new Set((pool ?? []).map((q) => q.kind))], [pool]);
  const filtered = useMemo(() => (pool ?? []).filter((q) => (!kind || q.kind === kind) && (!level || q.difficulty === level)), [pool, kind, level]);

  function start() {
    // Câu thuộc cùng một đoạn văn được giữ liền nhau
    const units: Q[][] = [];
    const byPassage: Record<string, Q[]> = {};
    for (const q of filtered) { if (q.passage_id) (byPassage[q.passage_id] ??= []).push(q); else units.push([q]); }
    Object.values(byPassage).forEach((g) => units.push(g));
    const out: Q[] = [];
    for (const u of shuffle(units)) { if (count && out.length >= count) break; out.push(...u); }
    setRun(out);
  }

  async function retryWrong() {
    setMsg(null);
    const { data } = await supabase.rpc("wrong_question_ids", { p_module: module });
    const ids = ((data as { question_id: string }[]) ?? []).map((r) => r.question_id).slice(0, 50);
    if (!ids.length) { setMsg("Bạn chưa có câu sai nào cần luyện lại."); return; }
    const { data: qs } = await supabase.from("questions").select(SELECT_Q).in("id", ids);
    setRun(shuffle(sortOpts((qs as Q[]) ?? [])));
  }

  if (run) return <QuizRunner questions={run} module={module} onExit={() => { setRun(null); setVersion((v) => v + 1); }} />;
  if (!pool) return <p className="text-sm text-muted">Đang tải…</p>;
  return (
    <div className="space-y-4">
      {pool.length === 0 ? <div className="card text-sm text-muted">{emptyText}</div> : (
        <div className="card space-y-3">
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Dạng bài">
            <option value="">{allKindsLabel}</option>
            {kinds.map((k) => <option key={k} value={k}>{KIND_VI[k] ?? k}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <select className="input" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Mức độ">
              <option value="">Mọi mức độ</option>{Object.entries(LEVEL_VI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select className="input" value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="Số câu">
              {[5, 10, 20, 0].map((n) => <option key={n} value={n}>{n === 0 ? "Tất cả" : `${n} câu`}</option>)}
            </select>
          </div>
          <button className="btn-primary w-full" disabled={filtered.length === 0} onClick={start}>
            {filtered.length ? `Bắt đầu (có ${filtered.length} câu phù hợp)` : "Chưa có câu nào ở lựa chọn này"}
          </button>
        </div>
      )}
      <button className="btn-ghost w-full" disabled={wrongN === 0} onClick={retryWrong}>Luyện lại câu sai ({wrongN} câu)</button>
      {msg && <p className="text-sm text-muted" role="status">{msg}</p>}
      <GuessList module={module} refreshKey={version} onPractice={setRun} />
      <ModuleResults key={version} module={module} scope="practice" />
    </div>
  );
}
