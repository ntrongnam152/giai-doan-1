import { useEffect, useState } from "react";
import { Flame } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { supabase } from "../lib/supabase";
import { useTheme } from "../lib/theme";

export default function Account() {
  const { profile, session, refreshProfile, signOut } = useAuth();
  const { dark, toggle } = useTheme();
  const [name, setName] = useState("");
  const [goal, setGoal] = useState(10);
  const [saved, setSaved] = useState<string | null>(null);
  const [streak, setStreak] = useState<{ current_streak: number; longest_streak: number } | null>(null);

  useEffect(() => { setName(profile?.display_name ?? ""); setGoal(profile?.daily_goal ?? 10); }, [profile]);
  useEffect(() => {
    if (!session) return;
    supabase.from("user_streaks").select("current_streak,longest_streak").eq("user_id", session.user.id).maybeSingle()
      .then(({ data }) => setStreak(data ?? { current_streak: 0, longest_streak: 0 }));
  }, [session]);

  async function save() {
    if (!session) return;
    const { error } = await supabase.from("profiles").update({ display_name: name.trim(), daily_goal: goal }).eq("id", session.user.id);
    setSaved(error ? "Chưa lưu được. Hãy thử lại." : "Đã lưu.");
    if (!error) await refreshProfile();
  }

  const initial = (name || session?.user.email || "?").charAt(0).toUpperCase();
  const avatar = profile?.avatar_url || (session?.user.user_metadata?.avatar_url as string | undefined);
  const joined = profile ? new Date(profile.created_at).toLocaleDateString("vi-VN") : "";

  return (
    <div className="space-y-4">
      <div className="card flex items-center gap-4">
        {avatar
          ? <img src={avatar} alt="" className="h-16 w-16 rounded-full object-cover" referrerPolicy="no-referrer" />
          : <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand text-2xl font-bold text-brand-ink">{initial}</div>}
        <div className="min-w-0">
          <div className="truncate font-semibold">{name || "Chưa đặt tên"}</div>
          <div className="truncate text-sm text-muted">{session?.user.email}</div>
          <div className="text-sm text-muted">Tham gia: {joined}</div>
        </div>
      </div>

      <div className="card">
        <h3 className="mb-2 font-semibold">Chuỗi học tập</h3>
        <div className="flex items-center gap-6 text-sm">
          <span className="flex items-center gap-1"><Flame className="h-4 w-4 text-flame" /> Hiện tại: <b>{streak?.current_streak ?? 0}</b> ngày</span>
          <span>Dài nhất: <b>{streak?.longest_streak ?? 0}</b> ngày</span>
        </div>
        <p className="mt-2 text-sm text-muted">Lịch sử và lượt khôi phục chuỗi sẽ có ở Giai đoạn 7.</p>
      </div>

      <div className="card space-y-3">
        <h3 className="font-semibold">Cài đặt tài khoản</h3>
        <label className="block text-sm">Tên hiển thị
          <input className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        </label>
        <label className="block text-sm">Mục tiêu mỗi ngày (số hoạt động)
          <input className="input mt-1" type="number" min={1} max={200} value={goal} onChange={(e) => setGoal(Number(e.target.value))} />
        </label>
        <div className="flex items-center gap-3">
          <button className="btn-primary" onClick={save}>Lưu thay đổi</button>
          {saved && <span className="text-sm text-muted" role="status">{saved}</span>}
        </div>
        <button className="btn-ghost w-full sm:w-auto" onClick={toggle}>Chế độ hiện tại: {dark ? "Tối" : "Sáng"} (bấm để đổi)</button>
      </div>

      <button className="btn-ghost w-full" onClick={signOut}>Đăng xuất</button>
    </div>
  );
}
