import { useCallback, useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { emptyFilters, speak, searchWords, POS_VI, type Filters, type WordList } from "../lib/vocab";
import { shuffle } from "../lib/grammar";

type Card = { id: string; word: string; ipa: string | null; audio_url: string | null; pos: string | null; meaning_vi: string; example_en: string | null; example_vi: string | null };
type Summary = { due_now: number; total_cards: number; mature_cards: number; reviewed_today: number; new_available: number };
type Rating = "not_remembered" | "hard" | "remembered";
const COLS = "id,word,ipa,audio_url,pos,meaning_vi,example_en,example_vi";
const RATE_VI: Record<Rating, string> = { not_remembered: "Chưa nhớ", hard: "Khó nhớ", remembered: "Đã nhớ" };

async function loadAll(f: Filters, max = 100): Promise<Card[]> {
  const out: Card[] = [];
  for (let off = 0; off < max; off += 30) {
    const rows = await searchWords(f, off);
    out.push(...rows);
    if (rows.length < 30) break;
  }
  return out.slice(0, max);
}

export default function Review() {
  const [tab, setTab] = useState<"on" | "ls">("on");
  const [sum, setSum] = useState<Summary | null>(null);
  const [lists, setLists] = useState<WordList[]>([]);
  const [listId, setListId] = useState("");
  const [newN, setNewN] = useState(10);
  const [level, setLevel] = useState("");
  const [deck, setDeck] = useState<{ name: string; cards: Card[]; srsDaily: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const { data } = await supabase.rpc("flashcard_summary");
    setSum(((data as Summary[]) ?? [])[0] ?? null);
  }, []);
  useEffect(() => {
    refresh();
    supabase.from("user_word_lists").select("id,name").order("created_at").then(({ data }) => setLists((data as WordList[]) ?? []));
  }, [refresh]);

  async function start(kind: "daily" | "favorite" | "wrong" | "list") {
    setBusy(true); setMsg(null);
    try {
      let cards: Card[] = [];
      let name = "";
      if (kind === "daily") {
        name = "Ôn tập hằng ngày";
        const { data: due } = await supabase.from("flashcards").select(`due_at,vocabulary!inner(${COLS})`).lte("due_at", new Date().toISOString()).order("due_at").limit(100);
        cards = ((due ?? []) as unknown as { vocabulary: Card }[]).map((r) => r.vocabulary);
        if (newN > 0) {
          const { data: fresh } = await supabase.rpc("new_cards", { p_limit: newN, p_level: level || null });
          cards.push(...((fresh as Card[]) ?? []));
        }
      } else if (kind === "favorite") { name = "Từ yêu thích"; cards = shuffle(await loadAll({ ...emptyFilters, status: "favorite" })); }
      else if (kind === "wrong") { name = "Từ hay trả lời sai"; cards = shuffle(await loadAll({ ...emptyFilters, status: "wrong" })); }
      else { name = lists.find((l) => l.id === listId)?.name ?? "Danh sách"; cards = shuffle(await loadAll({ ...emptyFilters, list: listId })); }
      if (cards.length === 0) {
        setMsg(kind === "daily" ? "Hôm nay không còn thẻ nào cần ôn. Tăng số từ mới hoặc quay lại sau."
          : kind === "favorite" ? "Bạn chưa có từ yêu thích nào. Bấm biểu tượng trái tim ở trang Từ vựng."
          : kind === "wrong" ? "Chưa có từ nào bị đánh dấu trả lời sai. Từ sẽ xuất hiện ở đây khi bạn chọn “Chưa nhớ”."
          : "Danh sách này chưa có từ nào.");
      } else setDeck({ name, cards, srsDaily: kind === "daily" });
    } catch { setMsg("Không tải được dữ liệu. Kiểm tra đã chạy file 004_flashcards.sql chưa."); }
    setBusy(false);
  }

  if (deck) return <Runner deck={deck} onExit={() => { setDeck(null); refresh(); }} />;

  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-lg border border-line bg-surface p-1 text-sm font-medium">
        {([["on", "Ôn tập"], ["ls", "Lịch sử ôn tập"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`min-h-[40px] flex-1 rounded-md ${tab === k ? "bg-brand text-brand-ink" : "text-muted"}`}>{l}</button>
        ))}
      </div>

      {tab === "on" && (
        <>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {[["Đến hạn ôn", sum?.due_now], ["Đã ôn hôm nay", sum?.reviewed_today], ["Tổng số thẻ", sum?.total_cards], ["Thẻ đã vững", sum?.mature_cards]].map(([l, n]) => (
              <div key={l as string} className="card p-3"><div className="text-2xl font-bold">{n ?? "–"}</div><div className="text-xs text-muted">{l}</div></div>
            ))}
          </div>
          <p className="text-xs text-muted">Thẻ “vững” là thẻ có chu kỳ ôn từ 21 ngày trở lên.</p>

          <section className="card space-y-3">
            <h3 className="font-semibold">Ôn tập hằng ngày</h3>
            <p className="text-sm text-muted">Gồm các thẻ đến hạn và một số từ mới (còn {sum?.new_available ?? "–"} từ chưa học).</p>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-sm">Từ mới mỗi lần
                <input className="input mt-1" type="number" min={0} max={50} value={newN} onChange={(e) => setNewN(Math.max(0, Math.min(50, Number(e.target.value))))} />
              </label>
              <label className="text-sm">Cấp độ từ mới
                <select className="input mt-1" value={level} onChange={(e) => setLevel(e.target.value)}>
                  <option value="">Mọi cấp</option>{["A2", "B1", "B2", "C1"].map((l) => <option key={l}>{l}</option>)}
                </select>
              </label>
            </div>
            <button className="btn-primary w-full" disabled={busy} onClick={() => start("daily")}>Bắt đầu ôn tập</button>
          </section>

          <section className="card space-y-2">
            <h3 className="font-semibold">Ôn theo bộ từ</h3>
            <button className="btn-ghost w-full" disabled={busy} onClick={() => start("favorite")}>Từ yêu thích</button>
            <button className="btn-ghost w-full" disabled={busy} onClick={() => start("wrong")}>Từ hay trả lời sai</button>
            <div className="flex gap-2">
              <select className="input" value={listId} onChange={(e) => setListId(e.target.value)} aria-label="Danh sách từ cá nhân">
                <option value="">{lists.length ? "Chọn danh sách của tôi" : "Bạn chưa có danh sách"}</option>
                {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <button className="btn-ghost shrink-0" disabled={busy || !listId} onClick={() => start("list")}>Ôn</button>
            </div>
          </section>
          {msg && <p role="status" className="text-sm text-muted">{msg}</p>}
        </>
      )}
      {tab === "ls" && <History />}
    </div>
  );
}

function Runner({ deck, onExit }: { deck: { name: string; cards: Card[]; srsDaily: boolean }; onExit: () => void }) {
  const [queue, setQueue] = useState<Card[]>(deck.cards);
  const [requeued, setRequeued] = useState<Record<string, number>>({});
  const [flip, setFlip] = useState(false);
  const [stats, setStats] = useState<Record<Rating, number>>({ not_remembered: 0, hard: 0, remembered: 0 });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const total = deck.cards.length;
  const done = stats.not_remembered + stats.hard + stats.remembered;
  const c = queue[0];

  async function rate(r: Rating) {
    if (saving || !c) return;
    setSaving(true); setErr(null);
    const { error } = await supabase.rpc("review_card", { p_vocab: c.id, p_rating: r });
    setSaving(false);
    if (error) { setErr("Chưa lưu được lần ôn này. Kiểm tra kết nối rồi thử lại."); return; }
    setStats((s) => ({ ...s, [r]: s[r] + 1 }));
    const again = r === "not_remembered" && (requeued[c.id] ?? 0) < 2;
    if (again) setRequeued({ ...requeued, [c.id]: (requeued[c.id] ?? 0) + 1 });
    setQueue(again ? [...queue.slice(1), c] : queue.slice(1));
    setFlip(false);
  }

  if (!c) {
    return (
      <div className="card space-y-2">
        <h3 className="text-lg font-semibold">Hoàn thành: {deck.name}</h3>
        <p className="text-sm">Đã nhớ {stats.remembered} • Khó nhớ {stats.hard} • Chưa nhớ {stats.not_remembered}</p>
        <p className="text-sm text-muted">Tiến độ và lịch ôn đã được lưu vào tài khoản.</p>
        <button className="btn-primary w-full" onClick={onExit}>Xong</button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm text-muted">
        <span>{deck.name}</span><span>Còn {queue.length} • Đã ôn {done}/{total}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full bg-brand" style={{ width: `${(done / Math.max(1, done + queue.length)) * 100}%` }} /></div>

      <button onClick={() => setFlip(!flip)} aria-label="Lật thẻ"
        className="card flex min-h-[260px] w-full flex-col items-center justify-center gap-2 p-6 text-center">
        <div className="text-3xl font-bold">{c.word}</div>
        {c.ipa && <div className="text-muted">{c.ipa}</div>}
        <span role="button" tabIndex={0} className="p-2 text-muted" onClick={(e) => { e.stopPropagation(); speak(c); }} aria-label="Phát âm"><Volume2 className="h-6 w-6" /></span>
        {flip ? (
          <div className="space-y-2">
            <div className="text-xl">{c.pos && <span className="mr-2 text-sm text-muted">{POS_VI[c.pos] ?? c.pos}</span>}{c.meaning_vi}</div>
            {c.example_en && <div className="text-sm"><div>{c.example_en}</div>{c.example_vi && <div className="text-muted">{c.example_vi}</div>}</div>}
          </div>
        ) : <div className="text-sm text-muted">Chạm để lật thẻ xem nghĩa</div>}
      </button>

      {err && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{err}</p>}
      {flip ? (
        <div className="grid grid-cols-3 gap-2">
          {(["not_remembered", "hard", "remembered"] as Rating[]).map((r) => (
            <button key={r} disabled={saving} onClick={() => rate(r)} className={r === "remembered" ? "btn-primary" : "btn-ghost"}>{RATE_VI[r]}</button>
          ))}
        </div>
      ) : <button className="btn-primary w-full" onClick={() => setFlip(true)}>Lật thẻ</button>}
      <button className="w-full text-sm text-muted underline" onClick={onExit}>Dừng (tiến độ đã ôn vẫn được giữ)</button>
    </div>
  );
}

function History() {
  const [rows, setRows] = useState<{ id: string; rating: Rating; reviewed_at: string; next_due_at: string | null; vocabulary: { word: string } | null }[] | null>(null);
  useEffect(() => {
    supabase.from("review_schedule").select("id,rating,reviewed_at,next_due_at,vocabulary(word)").order("reviewed_at", { ascending: false }).limit(100)
      .then(({ data }) => setRows((data ?? []) as unknown as NonNullable<typeof rows>));
  }, []);
  if (!rows) return <p className="text-sm text-muted">Đang tải…</p>;
  if (!rows.length) return <div className="card text-sm text-muted">Chưa có lần ôn nào. Hãy bắt đầu một phiên ôn tập.</div>;
  const fmt = (s: string) => new Date(s).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.id} className="card flex items-center gap-2 p-3 text-sm">
          <span className="min-w-0 flex-1 truncate font-medium">{r.vocabulary?.word ?? "(từ đã bị xóa)"}</span>
          <span className={r.rating === "remembered" ? "text-brand" : r.rating === "hard" ? "text-flame" : "text-red-600 dark:text-red-400"}>{RATE_VI[r.rating]}</span>
          <span className="text-xs text-muted">{fmt(r.reviewed_at)}{r.next_due_at ? ` → ${fmt(r.next_due_at)}` : ""}</span>
        </li>
      ))}
    </ul>
  );
}
