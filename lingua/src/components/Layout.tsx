import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  BarChart3, BookOpen, FileText, Flame, Layers, LayoutDashboard, Menu, Moon, PenLine, Shield, Sun, Target, User, X,
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { fetchStreak, type StreakStatus } from "../lib/streak";
import { useTheme } from "../lib/theme";

const NAV = [
  { to: "/", label: "Tổng quan", icon: LayoutDashboard, end: true },
  { to: "/tu-vung", label: "Từ vựng", icon: BookOpen },
  { to: "/ngu-phap", label: "Ngữ pháp", icon: PenLine },
  { to: "/on-tap", label: "Flashcard & Ôn tập", icon: Layers },
  { to: "/thpt", label: "Ôn thi THPT", icon: FileText },
  { to: "/hsa", label: "Ôn thi HSA", icon: Target },
  { to: "/thong-ke", label: "Thống kê học tập", icon: BarChart3 },
  { to: "/tai-khoan", label: "Tài khoản cá nhân", icon: User },
];

function StreakBadge() {
  const { session } = useAuth();
  const loc = useLocation();
  const [st, setSt] = useState<StreakStatus | null>(null);
  useEffect(() => {
    if (!session) return;
    const load = () => fetchStreak().then(setSt);
    load();
    window.addEventListener("streak-changed", load);
    return () => window.removeEventListener("streak-changed", load);
  }, [session, loc.pathname]);
  return (
    <div className="flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-semibold"
      title={st?.today_done ? "Hôm nay đã học" : "Hôm nay chưa học: hoàn thành một hoạt động để giữ chuỗi"}>
      <Flame className={`h-4 w-4 ${st?.today_done ? "text-flame" : "text-muted"}`} aria-hidden />
      <span>{st?.current_streak ?? 0} ngày</span>
    </div>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { isAdmin } = useAuth();
  const items = isAdmin ? [...NAV, { to: "/admin", label: "Quản trị", icon: Shield }] : NAV;
  return (
    <nav className="flex flex-col gap-1 p-3">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} onClick={onNavigate}
          className={({ isActive }) =>
            `flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
              isActive ? "bg-brand/10 text-brand" : "text-muted hover:bg-line/40 hover:text-ink"}`}>
          <Icon className="h-5 w-5 shrink-0" aria-hidden />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { dark, toggle } = useTheme();
  const loc = useLocation();
  const title = NAV.find((n) => (n.end ? loc.pathname === n.to : loc.pathname.startsWith(n.to)))?.label
    ?? (loc.pathname.startsWith("/admin") ? "Quản trị" : "Lingua VN");

  return (
    <div className="flex h-full">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-surface md:flex">
        <div className="px-6 pb-2 pt-6 text-lg font-bold">Lingua VN</div>
        <NavList />
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-surface pt-[env(safe-area-inset-top)]">
            <div className="flex items-center justify-between px-5 pb-2 pt-5">
              <span className="text-lg font-bold">Lingua VN</span>
              <button className="p-2" onClick={() => setOpen(false)} aria-label="Đóng menu"><X className="h-5 w-5" /></button>
            </div>
            <NavList onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-line bg-surface px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:px-8">
          <button className="-ml-2 p-2 md:hidden" onClick={() => setOpen(true)} aria-label="Mở menu"><Menu className="h-6 w-6" /></button>
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</h1>
          <StreakBadge />
          <button className="p-2 text-muted hover:text-ink" onClick={toggle} aria-label={dark ? "Chế độ sáng" : "Chế độ tối"}>
            {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </header>
        <main className="flex-1 overflow-y-auto px-4 py-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] md:px-8">
          <div className="mx-auto max-w-4xl"><Outlet /></div>
        </main>
      </div>
    </div>
  );
}
