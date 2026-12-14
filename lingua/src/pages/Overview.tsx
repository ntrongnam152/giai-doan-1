import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { supabase } from "../lib/supabase";
import { fetchStreak, type StreakStatus } from "../lib/streak";

const BLOCKS = [
  { title: "Từ vựng", note: "Số từ đã học và cần ôn sẽ hiện ở đây sau khi kho từ vựng có dữ liệu (Giai đoạn 2).", to: "/tu-vung" },
  { title: "Ngữ pháp", note: "Tiến độ 21 chuyên đề sẽ hiện ở đây (Giai đoạn 3).", to: "/ngu-phap" },
  { title: "Ôn tập hôm nay", note: "Số thẻ đến hạn ôn sẽ hiện ở đây (Giai đoạn 4).", to: "/on-tap" },
  { title: "Hoạt động gần đây", note: "Chưa có hoạt động nào. Bài học và bài làm của bạn sẽ được ghi lại tại đây.", to: "/thong-ke" },
];

export default function Overview() {
  const { profile, session } = useAuth();
  const [st, setSt] = useState<StreakStatus | null>(null);
  useEffect(() => { fetchStreak().then(setSt); }, []);
  const [due, setDue] = useState<number | null>(null);
  useEffect(() => { supabase.rpc("flashcard_summary").then(({ data }) => setDue(((data as { due_now: number }[]) ?? [])[0]?.due_now ?? null)); }, []);
  const name = profile?.display_name || session?.user.email?.split("@")[0] || "bạn";
  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-2xl font-bold">Xin chào, {name}</h2>
        <p className="mt-1 text-muted">Mục tiêu hôm nay: {profile?.daily_goal ?? 10} hoạt động học tập.</p>
      </section>
      {st?.recoverable && (
        <Link to="/tai-khoan" className="block rounded-lg border border-flame/50 bg-flame/10 p-3 text-sm">
          Chuỗi {st.lost_streak} ngày của bạn vừa bị gián đoạn. Bạn còn {st.remaining} lượt khôi phục tháng này. Bấm để xem.
        </Link>
      )}
      {st && !st.today_done && st.current_streak > 0 && <p className="text-sm text-muted">Hoàn thành một hoạt động học hôm nay để giữ chuỗi {st.current_streak} ngày.</p>}
      <section className="grid gap-3 sm:grid-cols-2">
        {BLOCKS.map((b) => (
          <Link key={b.title} to={b.to} className="card block transition-colors hover:bg-line/30">
            <h3 className="font-semibold">{b.title}</h3>
            <p className="mt-1 text-sm text-muted">{b.title === "Ôn tập hôm nay" && due !== null ? `Có ${due} thẻ đến hạn ôn.` : b.note}</p>
          </Link>
        ))}
      </section>
      <section className="card">
        <h3 className="font-semibold">Nội dung nên học tiếp</h3>
        <p className="mt-1 text-sm text-muted">Gợi ý sẽ xuất hiện sau khi bạn làm bài kiểm tra đầu vào (Giai đoạn 9) và có dữ liệu học tập.</p>
      </section>
    </div>
  );
}
