export default function SetupMissing() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <h1 className="text-xl font-bold">Chưa kết nối Supabase</h1>
      <p className="mt-2 text-muted">
        Tạo file <code>.env.local</code> với <code>VITE_SUPABASE_URL</code> và <code>VITE_SUPABASE_ANON_KEY</code>, rồi chạy lại.
        Xem <code>docs/HUONG_DAN_GIAI_DOAN_1.md</code>.
      </p>
    </div>
  );
}
