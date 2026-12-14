import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { isConfigured } from "./lib/supabase";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Overview from "./pages/Overview";
import Account from "./pages/Account";
import ComingSoon from "./pages/ComingSoon";
import SetupMissing from "./pages/SetupMissing";

function Gate() {
  const { session, loading, isAdmin } = useAuth();
  if (loading) return <div className="flex h-full items-center justify-center text-muted">Đang tải…</div>;
  if (!session) return <Login />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Overview />} />
        <Route path="tu-vung" element={<ComingSoon title="Từ vựng" phase="Giai đoạn 2" />} />
        <Route path="ngu-phap" element={<ComingSoon title="Ngữ pháp" phase="Giai đoạn 3">21 chuyên đề chính và Chuyên đề mở rộng là hai mục riêng.</ComingSoon>} />
        <Route path="on-tap" element={<ComingSoon title="Flashcard & Ôn tập" phase="Giai đoạn 4" />} />
        <Route path="thpt" element={<ComingSoon title="Ôn thi THPT" phase="Giai đoạn 5" />} />
        <Route path="hsa" element={<ComingSoon title="Ôn thi HSA" phase="Giai đoạn 6" />} />
        <Route path="thong-ke" element={<ComingSoon title="Thống kê học tập" phase="Giai đoạn 9" />} />
        <Route path="tai-khoan" element={<Account />} />
        <Route path="admin/*" element={isAdmin ? <ComingSoon title="Quản trị" phase="Giai đoạn 8" /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  if (!isConfigured) return <SetupMissing />;
  return <AuthProvider><Gate /></AuthProvider>;
}
