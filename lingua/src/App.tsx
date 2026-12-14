import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { isConfigured } from "./lib/supabase";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Overview from "./pages/Overview";
import Account from "./pages/Account";
import Vocab from "./pages/Vocab";
import Grammar from "./pages/Grammar";
import Review from "./pages/Review";
import Thpt from "./pages/Thpt";
import Hsa from "./pages/Hsa";
import ComingSoon from "./pages/ComingSoon";
import SetupMissing from "./pages/SetupMissing";
const AdminRoutes = lazy(() => import("./pages/admin/AdminRoutes"));

function Gate() {
  const { session, loading, isAdmin } = useAuth();
  if (loading) return <div className="flex h-full items-center justify-center text-muted">Đang tải…</div>;
  if (!session) return <Login />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Overview />} />
        <Route path="tu-vung" element={<Vocab />} />
        <Route path="ngu-phap/*" element={<Grammar />} />
        <Route path="on-tap" element={<Review />} />
        <Route path="thpt" element={<Thpt />} />
        <Route path="hsa" element={<Hsa />} />
        <Route path="thong-ke" element={<ComingSoon title="Thống kê học tập" phase="Giai đoạn 9" />} />
        <Route path="tai-khoan" element={<Account />} />
        <Route path="admin/*" element={isAdmin ? <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}><AdminRoutes /></Suspense> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  if (!isConfigured) return <SetupMissing />;
  return <AuthProvider><Gate /></AuthProvider>;
}
