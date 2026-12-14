import { useCallback, useEffect, useState } from "react";
import { Flame } from "lucide-react";
import { supabase } from "../lib/supabase";
import { fetchStreak, vnToday, type StreakStatus } from "../lib/streak";

type Rec = { id: string; restored_streak: number; used_at: string; broken_date: string };
const WD = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export default function StreakCard() {
  const [st, setSt] = useState<StreakStatus | null>(null);
  const [days, setDays] = useState<Set<string>>(new Set());
  const [recs, setRecs] = useState<Rec[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setSt(await fetchStreak());
    const { data } = await supabase.rpc("active_days", { p_days: 120 });
    setDays(new Set(((data as string[]) ?? []).map(String)));
    const r = await supabase.from("streak_recovery_records").select("id,restored_streak,used_at,broken_date").order("used_at", { ascending: false }).limit(10);
    setRecs((r.data as Rec[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function recover() {
    if (!st) return;
    const after = st.remaining - 1;
    const ok = confirm(`Dùng 1 lượt khôi phục để lấy lại chuỗi ${st.lost_streak} ngày?\nSau khi dùng bạn còn ${after} lượt trong tháng này.\nKhôi phục không cộng thêm ngày học cho ngày bị bỏ lỡ.`);
    if (!ok) return;
    setBusy(true); setMsg(null);
    const { error } = await supabase.rpc("recover_streak");
    setBusy(false);
    setMsg(error ? "Không khôi phục được. Có thể đã hết thời hạn hoặc hết lượt." : "Đã khôi phục chuỗi học tập.");
    load();
    window.dispatchEvent(new Event("streak-changed"));
  }

  // lịch của tháng hiện tại (giờ Việt Nam)
  const today = vnToday();
  const [y, m] = today.split("-").map(Number);
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)];
  const key = (d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const fmt = (s: string) => new Date(s).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

  return (
    <div className="card space-y-3">
      <h3 className="font-semibold">Chuỗi học tập</h3>
      {!st ? <p className="text-sm text-muted">Đang tải… (cần chạy file 007_streak_guess.sql)</p> : (
        <>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
            <span className="flex items-center gap-1"><Flame className={`h-4 w-4 ${st.today_done ? "text-flame" : "text-muted"}`} /> Hiện tại: <b>{st.current_streak}</b> ngày</span>
            <span>Dài nhất: <b>{st.longest_streak}</b> ngày</span>
            <span className="text-muted">{st.today_done ? "Hôm nay đã học" : "Hôm nay chưa học"}</span>
          </div>
          <div className="text-sm">
            Lượt khôi phục tháng này: <b>còn {st.remaining}/{st.quota}</b>
            <div className="text-xs text-muted">
              {st.bonus ? "2 lượt mặc định + 1 lượt thưởng vì tháng trước bạn học đủ mọi ngày." : "2 lượt mặc định. Học đủ mọi ngày trong một tháng để nhận thêm 1 lượt cho tháng sau."} Lượt chưa dùng không chuyển sang tháng sau.
            </div>
          </div>
          {st.recoverable && (
            <div className="rounded-lg border border-flame/50 bg-flame/10 p-3 text-sm">
              Chuỗi {st.lost_streak} ngày của bạn vừa bị gián đoạn. Bạn có thể dùng 1 lượt để lấy lại chuỗi (chỉ trong hôm nay).
              <button className="btn-primary mt-2 w-full" disabled={busy} onClick={recover}>Khôi phục chuỗi {st.lost_streak} ngày</button>
            </div>
          )}
          {!st.recoverable && st.lost_streak > 0 && <p className="text-xs text-muted">Chuỗi {st.lost_streak} ngày đã bị gián đoạn và không còn khôi phục được (hết thời hạn hoặc hết lượt).</p>}
          {msg && <p role="status" className="text-sm text-muted">{msg}</p>}
        </>
      )}
      <div>
        <div className="mb-1 text-sm font-medium">Tháng {m}/{y}</div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {WD.map((w) => <div key={w} className="text-muted">{w}</div>)}
          {cells.map((d, i) => d === null ? <div key={i} /> : (
            <div key={i} className={`rounded py-1 ${days.has(key(d)) ? "bg-flame/80 font-semibold text-white" : "bg-line/40 text-muted"} ${key(d) === today ? "ring-1 ring-brand" : ""}`}>{d}</div>
          ))}
        </div>
      </div>
      {recs.length > 0 && (
        <div className="text-sm"><div className="mb-1 font-medium">Lịch sử khôi phục</div>
          <ul className="space-y-1 text-muted">{recs.map((r) => <li key={r.id}>{fmt(r.used_at)}: khôi phục chuỗi {r.restored_streak} ngày (ngày bỏ lỡ {fmt(r.broken_date)})</li>)}</ul></div>
      )}
    </div>
  );
}
