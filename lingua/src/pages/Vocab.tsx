import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Heart, Plus, Search, Trash2, Volume2, X } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { supabase } from "../lib/supabase";
import {
  emptyFilters, IMPORTANCE_VI, PAGE, POS, POS_VI, searchWords, setFavorite, setLearned, speak,
  type Filters, type Topic, type Word, type WordList,
} from "../lib/vocab";

type Tab = "kho" | "ds" | "lichsu";

export default function Vocab() {
  const { session } = useAuth();
  const uid = session!.user.id;
  const [tab, setTab] = useState<Tab>("kho");
  const [f, setF] = useState<Filters>(emptyFilters);
  const [words, setWords] = useState<Word[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [lists, setLists] = useState<WordList[]>([]);
  const [sel, setSel] = useState<Word | null>(null);
  const reqId = useRef(0);

  const topicName = useMemo(() => Object.fromEntries(topics.map((t) => [t.id, t.name_vi])), [topics]);

  const loadLists = useCallback(async () => {
    const { data } = await supabase.from("user_word_lists").select("id,name").order("created_at");
    setLists((data as WordList[]) ?? []);
  }, []);

  useEffect(() => {
    supabase.from("vocabulary_topics").select("id,slug,name_vi,name_en").order("sort_order").then(({ data }) => setTopics((data as Topic[]) ?? []));
    loadLists();
  }, [loadLists]);

  const load = useCallback(async (filters: Filters, offset: number) => {
    const id = ++reqId.current;
    setLoading(true); setError(null);
    try {
      const rows = await searchWords(filters, offset);
      if (id !== reqId.current) return;
      setWords((prev) => (offset === 0 ? rows : [...prev, ...rows]));
      setTotal(rows[0]?.total_count ?? (offset === 0 ? 0 : total));
    } catch (e) {
      if (id === reqId.current) setError("Không tải được từ vựng. Kiểm tra đã chạy file 002_schema_vocabulary.sql chưa.");
    } finally { if (id === reqId.current) setLoading(false); }
  }, [total]);

  useEffect(() => {
    if (tab !== "kho") return;
    const t = setTimeout(() => load(f, 0), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f, tab]);

  const patch = (id: string, p: Partial<Word>) => {
    setWords((ws) => ws.map((w) => (w.id === id ? { ...w, ...p } : w)));
    setSel((s) => (s && s.id === id ? { ...s, ...p } : s));
  };
  const toggleLearned = async (w: Word) => { patch(w.id, { is_learned: !w.is_learned }); await setLearned(uid, w.id, !w.is_learned); };
  const toggleFav = async (w: Word) => { patch(w.id, { is_favorite: !w.is_favorite }); await setFavorite(uid, w.id, !w.is_favorite); };
  const set = (k: keyof Filters) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-lg border border-line bg-surface p-1 text-sm font-medium">
        {([["kho", "Kho từ"], ["ds", "Danh sách của tôi"], ["lichsu", "Lịch sử"]] as [Tab, string][]).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`min-h-[40px] flex-1 rounded-md ${tab === k ? "bg-brand text-brand-ink" : "text-muted"}`}>{l}</button>
        ))}
      </div>

      {tab === "kho" && (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted" />
            <input className="input pl-9" placeholder="Tìm từ tiếng Anh hoặc nghĩa tiếng Việt" value={f.q} onChange={set("q")} />
          </div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            <select className="input" value={f.level} onChange={set("level")} aria-label="Cấp độ">
              <option value="">Mọi cấp độ</option>{["A2", "B1", "B2", "C1"].map((l) => <option key={l}>{l}</option>)}
            </select>
            <select className="input" value={f.topic} onChange={set("topic")} aria-label="Chủ đề">
              <option value="">Mọi chủ đề</option>{topics.map((t) => <option key={t.id} value={t.id}>{t.name_vi}</option>)}
            </select>
            <select className="input" value={f.pos} onChange={set("pos")} aria-label="Từ loại">
              <option value="">Mọi từ loại</option>{POS.map((p) => <option key={p} value={p}>{POS_VI[p]}</option>)}
            </select>
            <select className="input" value={f.importance} onChange={set("importance")} aria-label="Mức độ quan trọng">
              <option value="">Mọi mức quan trọng</option>{[3, 2, 1].map((n) => <option key={n} value={n}>{IMPORTANCE_VI[n]}</option>)}
            </select>
            <select className="input" value={f.status} onChange={set("status")} aria-label="Trạng thái">
              <option value="all">Tất cả trạng thái</option><option value="unlearned">Chưa học</option><option value="learned">Đã học</option>
              <option value="favorite">Yêu thích</option><option value="wrong">Hay trả lời sai</option>
            </select>
            <select className="input" value={f.list} onChange={set("list")} aria-label="Danh sách">
              <option value="">Mọi danh sách</option>{lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>

          {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          <p className="text-sm text-muted">{loading && words.length === 0 ? "Đang tải…" : `${total.toLocaleString("vi-VN")} từ`}</p>

          {!loading && !error && total === 0 && (
            <div className="card text-sm text-muted">
              {f.q || f.level || f.topic || f.pos || f.importance || f.list || f.status !== "all"
                ? "Không có từ nào khớp bộ lọc. Thử bỏ bớt bộ lọc."
                : "Kho từ vựng đang trống. Admin cần nhập dữ liệu thật (xem docs/HUONG_DAN_GIAI_DOAN_2.md)."}
            </div>
          )}

          <ul className="space-y-2">
            {words.map((w) => (
              <li key={w.id} className="card flex items-start gap-2 p-3">
                <button className="min-w-0 flex-1 text-left" onClick={() => setSel(w)}>
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-base font-semibold">{w.word}</span>
                    {w.ipa && <span className="text-sm text-muted">{w.ipa}</span>}
                    {w.pos && <span className="text-xs text-muted">{POS_VI[w.pos] ?? w.pos}</span>}
                  </div>
                  <div className="text-sm">{w.meaning_vi}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                    <span className="rounded bg-brand/10 px-1.5 py-0.5 font-medium text-brand">{w.level}</span>
                    {w.topic_id && <span className="rounded bg-line/60 px-1.5 py-0.5 text-muted">{topicName[w.topic_id]}</span>}
                    {w.is_learned && <span className="rounded bg-brand/10 px-1.5 py-0.5 text-brand">Đã học</span>}
                    {w.wrong_count > 0 && <span className="rounded bg-flame/15 px-1.5 py-0.5 text-flame">Sai {w.wrong_count} lần</span>}
                  </div>
                </button>
                <button className="p-2 text-muted hover:text-ink" onClick={() => speak(w)} aria-label={`Phát âm ${w.word}`}><Volume2 className="h-5 w-5" /></button>
                <button className="p-2" onClick={() => toggleFav(w)} aria-label={w.is_favorite ? "Bỏ yêu thích" : "Yêu thích"}>
                  <Heart className={`h-5 w-5 ${w.is_favorite ? "fill-flame text-flame" : "text-muted"}`} />
                </button>
              </li>
            ))}
          </ul>
          {words.length < total && (
            <button className="btn-ghost w-full" disabled={loading} onClick={() => load(f, words.length)}>
              {loading ? "Đang tải…" : `Xem thêm (${PAGE} từ)`}
            </button>
          )}
        </>
      )}

      {tab === "ds" && <Lists lists={lists} reload={loadLists} onOpen={(id) => { setF({ ...emptyFilters, list: id }); setTab("kho"); }} />}
      {tab === "lichsu" && <History />}

      {sel && <Detail w={sel} lists={lists} topicName={topicName} onClose={() => setSel(null)}
        onLearned={toggleLearned} onFav={toggleFav} onOpenWord={(q) => { setSel(null); setF({ ...emptyFilters, q }); setTab("kho"); }} />}
    </div>
  );
}

function Detail({ w, lists, topicName, onClose, onLearned, onFav, onOpenWord }: {
  w: Word; lists: WordList[]; topicName: Record<string, string>; onClose: () => void;
  onLearned: (w: Word) => void; onFav: (w: Word) => void; onOpenWord: (q: string) => void;
}) {
  const [related, setRelated] = useState<{ id: string; word: string; meaning_vi: string }[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const names = [...w.synonyms, ...w.antonyms];
      const out: typeof related = [];
      if (names.length) {
        const { data } = await supabase.from("vocabulary").select("id,word,meaning_vi").in("word", names).limit(12);
        out.push(...((data as typeof related) ?? []));
      }
      if (w.topic_id) {
        const { data } = await supabase.from("vocabulary").select("id,word,meaning_vi").eq("topic_id", w.topic_id).neq("id", w.id).eq("level", w.level).limit(6);
        for (const r of (data as typeof related) ?? []) if (!out.some((o) => o.id === r.id)) out.push(r);
      }
      setRelated(out);
    })();
  }, [w.id, w.synonyms, w.antonyms, w.topic_id, w.level]);

  async function addToList(listId: string) {
    const { error } = await supabase.from("user_word_list_items").upsert({ list_id: listId, vocab_id: w.id });
    setMsg(error ? "Chưa thêm được." : "Đã thêm vào danh sách.");
  }
  const chips = (label: string, items: string[]) => items.length > 0 && (
    <div><div className="text-sm font-semibold">{label}</div><div className="mt-1 flex flex-wrap gap-1.5 text-sm">
      {items.map((i) => <span key={i} className="rounded bg-line/60 px-2 py-0.5">{i}</span>)}</div></div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center" onClick={onClose} role="dialog" aria-modal="true">
      <div className="max-h-[90%] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-2xl bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] md:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-2xl font-bold">{w.word}</div>
            <div className="text-sm text-muted">{[w.ipa, w.pos && (POS_VI[w.pos] ?? w.pos), w.level, w.topic_id && topicName[w.topic_id]].filter(Boolean).join(" • ")}</div>
          </div>
          <button className="p-2" onClick={() => speak(w)} aria-label="Phát âm"><Volume2 className="h-5 w-5" /></button>
          <button className="p-2" onClick={onClose} aria-label="Đóng"><X className="h-5 w-5" /></button>
        </div>
        <div className="text-lg">{w.meaning_vi}</div>
        {w.definition_en && <p className="text-sm text-muted">{w.definition_en}</p>}
        {w.example_en && (
          <div className="rounded-lg bg-line/40 p-3 text-sm"><div>{w.example_en}</div>{w.example_vi && <div className="mt-1 text-muted">{w.example_vi}</div>}</div>
        )}
        {chips("Từ đồng nghĩa", w.synonyms)}{chips("Từ trái nghĩa", w.antonyms)}
        {chips("Collocations", w.collocations)}{chips("Phrasal verbs", w.phrasal_verbs)}
        <div className="text-sm text-muted">Mức độ trong thi cử: {IMPORTANCE_VI[w.importance]}</div>

        {related.length > 0 && (
          <div><div className="text-sm font-semibold">Từ liên quan</div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {related.map((r) => <button key={r.id} onClick={() => onOpenWord(r.word)} className="rounded border border-line px-2 py-1 text-sm" title={r.meaning_vi}>{r.word}</button>)}
            </div></div>
        )}

        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => onLearned(w)}><Check className="h-4 w-4" />{w.is_learned ? "Bỏ đánh dấu đã học" : "Đánh dấu đã học"}</button>
          <button className="btn-ghost" onClick={() => onFav(w)}><Heart className={`h-4 w-4 ${w.is_favorite ? "fill-flame text-flame" : ""}`} />{w.is_favorite ? "Đã yêu thích" : "Yêu thích"}</button>
        </div>
        <div>
          <select className="input" defaultValue="" onChange={(e) => e.target.value && addToList(e.target.value)} aria-label="Thêm vào danh sách">
            <option value="" disabled>{lists.length ? "Thêm vào danh sách của tôi…" : "Chưa có danh sách. Tạo ở tab Danh sách của tôi."}</option>
            {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          {msg && <p className="mt-1 text-sm text-muted" role="status">{msg}</p>}
        </div>
      </div>
    </div>
  );
}

function Lists({ lists, reload, onOpen }: { lists: WordList[]; reload: () => void; onOpen: (id: string) => void }) {
  const [name, setName] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    supabase.from("user_word_list_items").select("list_id").then(({ data }) => {
      const c: Record<string, number> = {};
      (data ?? []).forEach((r: { list_id: string }) => { c[r.list_id] = (c[r.list_id] ?? 0) + 1; });
      setCounts(c);
    });
  }, [lists]);
  async function create() {
    if (!name.trim()) return;
    await supabase.from("user_word_lists").insert({ name: name.trim() });
    setName(""); reload();
  }
  async function remove(id: string) {
    if (!confirm("Xóa danh sách này? Các từ trong kho không bị xóa.")) return;
    await supabase.from("user_word_lists").delete().eq("id", id); reload();
  }
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input className="input" placeholder="Tên danh sách mới" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        <button className="btn-primary shrink-0" onClick={create}><Plus className="h-4 w-4" />Tạo</button>
      </div>
      {lists.length === 0 && <div className="card text-sm text-muted">Bạn chưa có danh sách nào. Tạo danh sách, rồi thêm từ từ màn hình chi tiết của từ.</div>}
      {lists.map((l) => (
        <div key={l.id} className="card flex items-center gap-2 p-3">
          <button className="min-w-0 flex-1 text-left" onClick={() => onOpen(l.id)}>
            <div className="truncate font-semibold">{l.name}</div><div className="text-sm text-muted">{counts[l.id] ?? 0} từ</div>
          </button>
          <button className="p-2 text-muted hover:text-red-600" onClick={() => remove(l.id)} aria-label={`Xóa ${l.name}`}><Trash2 className="h-5 w-5" /></button>
        </div>
      ))}
    </div>
  );
}

function History() {
  const [rows, setRows] = useState<{ id: string; created_at: string; word: string }[] | null>(null);
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("study_sessions").select("id,ref_id,created_at").eq("activity", "vocab_learned").order("created_at", { ascending: false }).limit(50);
      const ids = (data ?? []).map((r) => r.ref_id).filter(Boolean);
      const { data: ws } = ids.length ? await supabase.from("vocabulary").select("id,word").in("id", ids) : { data: [] };
      const m = Object.fromEntries((ws ?? []).map((w: { id: string; word: string }) => [w.id, w.word]));
      setRows((data ?? []).map((r) => ({ id: r.id, created_at: r.created_at, word: m[r.ref_id] ?? "(từ đã bị xóa)" })));
    })();
  }, []);
  if (!rows) return <p className="text-sm text-muted">Đang tải…</p>;
  if (!rows.length) return <div className="card text-sm text-muted">Chưa có lịch sử. Khi bạn đánh dấu một từ là đã học, nó sẽ được ghi lại ở đây.</div>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.id} className="card flex justify-between p-3 text-sm">
          <span className="font-medium">{r.word}</span>
          <span className="text-muted">Đã học • {new Date(r.created_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</span>
        </li>
      ))}
    </ul>
  );
}
