import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import QuizRunner, { type Section } from "./QuizRunner";
import ModuleResults from "./ModuleResults";
import type { Q } from "../lib/grammar";
import { SELECT_Q, sortOpts } from "../lib/questions";

type Exam = {
  id: string; mode: "practice" | "mock"; title: string; year: number | null; duration_minutes: number | null;
  max_score: number | null; config: { sections?: Section[] } | null; questions: { count: number }[];
};

/** Ngân hàng đề + làm bài trực tuyến cho module thpt hoặc hsa. */
export default function ExamBank({ module, emptyText }: { module: "thpt" | "hsa"; emptyText: string }) {
  const [exams, setExams] = useState<Exam[] | null>(null);
  const [mode, setMode] = useState("");
  const [intro, setIntro] = useState<Exam | null>(null);
  const [noAnswer, setNoAnswer] = useState(0);
  const [run, setRun] = useState<{ exam: Exam; qs: Q[] } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    supabase.from("mock_exams").select("*, questions(count)").eq("exam_type", module)
      .order("year", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false })
      .then(({ data }) => setExams((data as unknown as Exam[]) ?? []));
  }, [module, version]);

  useEffect(() => {
    if (!intro) return;
    supabase.from("questions").select("id", { count: "exact", head: true }).eq("exam_id", intro.id).eq("has_official_answer", false)
      .then(({ count }) => setNoAnswer(count ?? 0));
  }, [intro]);

  async function begin(e: Exam) {
    setMsg(null);
    const { data } = await supabase.from("questions").select(SELECT_Q).eq("exam_id", e.id).order("exam_position");
    const qs = sortOpts((data as Q[]) ?? []);
    if (!qs.length) { setMsg("Đề này chưa có câu hỏi."); return; }
    setIntro(null); setRun({ exam: e, qs });
  }

  if (run) {
    const e = run.exam;
    return <QuizRunner questions={run.qs} module={module} examId={e.id} timerSeconds={e.duration_minutes ? e.duration_minutes * 60 : null}
      maxScore={e.max_score} sections={e.config?.sections} onExit={() => { setRun(null); setVersion((v) => v + 1); }} />;
  }
  if (intro) {
    const n = intro.questions?.[0]?.count ?? 0;
    return (
      <div className="card space-y-2">
        <h3 className="text-lg font-semibold">{intro.title}</h3>
        <ul className="space-y-1 text-sm">
          <li>Số câu: {n}</li>
          <li>Thời gian: {intro.duration_minutes ? `${intro.duration_minutes} phút (tự nộp khi hết giờ)` : "chưa cấu hình, không đếm ngược"}</li>
          <li>Thang điểm: {intro.max_score ? `${intro.max_score} điểm` : "chưa cấu hình, hiển thị số câu đúng"}</li>
        </ul>
        {noAnswer > 0 && <p className="rounded-lg bg-flame/10 p-2 text-sm text-flame">{noAnswer} câu trong đề chưa có đáp án chính thức. Các câu này sẽ không được tính điểm.</p>}
        <p className="text-sm text-muted">Dùng nút “Đoán” để đánh dấu câu bạn đang đoán. Có thể đổi câu tự do trước khi nộp bài.</p>
        {msg && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{msg}</p>}
        <button className="btn-primary w-full" onClick={() => begin(intro)}>Bắt đầu làm bài</button>
        <button className="btn-ghost w-full" onClick={() => setIntro(null)}>Quay lại</button>
      </div>
    );
  }
  if (!exams) return <p className="text-sm text-muted">Đang tải…</p>;
  const shown = exams.filter((e) => !mode || e.mode === mode);
  return (
    <div className="space-y-4">
      <select className="input" value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Loại đề">
        <option value="">Tất cả đề</option><option value="practice">Đề luyện tập</option><option value="mock">Đề thi thử</option>
      </select>
      {shown.length === 0 && <div className="card text-sm text-muted">{emptyText}</div>}
      <ul className="space-y-2">
        {shown.map((e) => {
          const n = e.questions?.[0]?.count ?? 0;
          return (
            <li key={e.id} className="card flex items-center gap-2 p-3">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{e.title}</div>
                <div className="text-xs text-muted">
                  {e.mode === "mock" ? "Đề thi thử" : "Đề luyện tập"}{e.year ? ` • ${e.year}` : ""} • {n} câu • {e.duration_minutes ? `${e.duration_minutes} phút` : "chưa cấu hình thời gian"}
                </div>
              </div>
              <button className="btn-primary min-h-[40px] px-3" disabled={n === 0} onClick={() => setIntro(e)}>{n === 0 ? "Chưa có câu" : "Làm bài"}</button>
            </li>
          );
        })}
      </ul>
      <ModuleResults key={version} module={module} scope="exam" />
    </div>
  );
}
