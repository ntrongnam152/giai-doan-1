import { useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg({ ok: false, text: "Email hoặc mật khẩu chưa đúng." });
    } else {
      const { data, error } = await supabase.auth.signUp({
        email, password, options: { data: { display_name: name }, emailRedirectTo: window.location.origin },
      });
      if (error) setMsg({ ok: false, text: error.message });
      else if (!data.session) setMsg({ ok: true, text: "Đã gửi email xác nhận. Hãy mở email và bấm vào liên kết để kích hoạt tài khoản." });
    }
    setBusy(false);
  }

  async function google() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
    if (error) setMsg({ ok: false, text: "Chưa thể đăng nhập bằng Google. Kiểm tra cấu hình Google trong Supabase." });
  }

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-bold">Lingua VN</h1>
        <p className="mt-1 text-muted">Học từ vựng, ngữ pháp và ôn thi THPT, HSA.</p>

        <button className="btn-ghost mt-8 w-full" onClick={google} type="button">Tiếp tục với Google</button>
        <div className="my-5 text-center text-sm text-muted">hoặc dùng email</div>

        <form onSubmit={submit} className="space-y-3">
          {mode === "up" && (
            <input className="input" placeholder="Tên hiển thị" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
          )}
          <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          <input className="input" type="password" placeholder="Mật khẩu (tối thiểu 8 ký tự)" minLength={8} value={password}
            onChange={(e) => setPassword(e.target.value)} required autoComplete={mode === "in" ? "current-password" : "new-password"} />
          <button className="btn-primary w-full" disabled={busy}>{mode === "in" ? "Đăng nhập" : "Tạo tài khoản"}</button>
        </form>

        {msg && <p role="alert" className={`mt-4 text-sm ${msg.ok ? "text-brand" : "text-red-600 dark:text-red-400"}`}>{msg.text}</p>}

        <button className="mt-6 text-sm text-brand underline" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(null); }}>
          {mode === "in" ? "Chưa có tài khoản? Đăng ký" : "Đã có tài khoản? Đăng nhập"}
        </button>
      </div>
    </div>
  );
}
