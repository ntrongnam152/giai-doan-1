import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { supabase } from "../../lib/supabase";
import ImportWizard from "./ImportWizard";

const fmt = (s: string | null) => (s ? new Date(s).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
async function names(ids: (string | null)[], table: "profiles" | "uploaded_files", col: string) {
  const u = [...new Set(ids.filter(Boolean))] as string[];
  if (!u.length) return {} as Record<string, string>;
  const { data } = await supabase.from(table).select(`id,${col}`).in("id", u);
  return Object.fromEntries(((data as unknown as Record<string, string>[]) ?? []).map((r) => [r.id, r[col]]));
}

// ============ TẢI FILE + QUẢN LÝ FILE ============
export function FilesSection() {
  const [tab, setTab] = useState<"new" | "list">("new");
  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-lg border border-line bg-surface p-1 text-sm font-medium">
        {([["new", "Tải file mới"], ["list", "Các file đã tải"]] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`min-h-[40px] flex-1 rounded-md ${tab === k ? "bg-brand text-brand-ink" : "text-muted"}`}>{l}</button>)}
      </div>
      {tab === "new" ? <ImportWizard /> : <FilesList />}
    </div>
  );
}

type FRow = { id: string; file_name: string; file_type: string; data_kind: string | null; status: string; warnings: string[]; storage_path: string | null; uploaded_by: string | null; created_at: string };
function FilesList() {
  const [rows, setRows] = useState<FRow[] | null>(null); const [who, setWho] = useState<Record<string, string>>({}); const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(async () => {
    const { data } = await supabase.from("uploaded_files").select("*").order("created_at", { ascending: false }).limit(200);
    const r = (data as FRow[]) ?? []; setRows(r); setWho(await names(r.map((x) => x.uploaded_by), "profiles", "display_name"));
  }, []);
  useEffect(() => { load(); }, [load]);
  async function download(r: FRow) {
    const { data, error } = await supabase.storage.from("imports").createSignedUrl(r.storage_path!, 60);
    if (error || !data) setMsg("Không tạo được liên kết tải."); else window.open(data.signedUrl, "_blank");
  }
  async function remove(r: FRow) {
    if (!confirm(`Xóa toàn bộ nội dung đã nhập từ file “${r.file_name}”?\nChỉ xóa các mục do file này thêm mới. Dữ liệu học của người dùng gắn với các mục đó (yêu thích, tiến độ, câu trả lời) cũng bị xóa.\nBạn nên sao lưu trước.`)) return;
    const { data, error } = await supabase.rpc("admin_delete_import", { p_file: r.id });
    setMsg(error ? "Không xóa được: " + error.message : "Đã xóa: " + JSON.stringify(data)); load();
  }
  if (!rows) return <p className="text-sm text-muted">Đang tải…</p>;
  return (
    <div className="space-y-2">
      {msg && <p role="status" className="text-sm text-muted">{msg}</p>}
      {rows.length === 0 && <div className="card text-sm text-muted">Chưa có file nào được tải lên.</div>}
      {rows.map((r) => (
        <div key={r.id} className="card space-y-1 p-3 text-sm">
          <div className="flex items-center gap-2"><span className="min-w-0 flex-1 truncate font-medium">{r.file_name}</span>
            <span className={`rounded px-1.5 text-xs ${r.status === "imported" ? "bg-brand/15 text-brand" : r.status === "failed" ? "bg-red-500/15 text-red-600" : "bg-line text-muted"}`}>{({ imported: "Đã nhập", failed: "Lỗi", removed: "Đã xóa dữ liệu" } as Record<string, string>)[r.status] ?? r.status}</span></div>
          <div className="text-xs text-muted">{r.file_type.toUpperCase()} • {r.data_kind} • {who[r.uploaded_by ?? ""] ?? "?"} • {fmt(r.created_at)}</div>
          {r.warnings?.length > 0 && <details className="text-xs text-flame"><summary className="cursor-pointer">{r.warnings.length} cảnh báo khi đọc file</summary>{r.warnings.map((w, i) => <div key={i}>{w}</div>)}</details>}
          <div className="flex gap-4">{r.storage_path && <button className="text-brand underline" onClick={() => download(r)}>Tải file gốc</button>}
            {r.status === "imported" && <button className="text-red-600 underline" onClick={() => remove(r)}>Xóa dữ liệu đã nhập từ file này</button>}</div>
        </div>))}
    </div>
  );
}

// ============ NGƯỜI DÙNG ============
type URow = { id: string; email: string | null; display_name: string | null; role: "user" | "admin"; created_at: string; last_active_date: string | null; current_streak: number; learned_words: number; quizzes: number };
export function UsersManager() {
  const { session } = useAuth();
  const [rows, setRows] = useState<URow[] | null>(null); const [q, setQ] = useState(""); const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(async () => { const { data, error } = await supabase.rpc("admin_user_list"); if (error) setMsg("Không tải được danh sách. Kiểm tra đã chạy 008_admin_import.sql."); setRows((data as URow[]) ?? []); }, []);
  useEffect(() => { load(); }, [load]);
  async function setRole(u: URow, role: "user" | "admin") {
    if (!confirm(`${role === "admin" ? "Cấp quyền Admin cho" : "Thu hồi quyền Admin của"} ${u.email ?? u.display_name}?`)) return;
    const { error } = await supabase.rpc("admin_set_role", { p_user: u.id, p_role: role });
    setMsg(error ? (error.message.includes("cannot_demote_self") ? "Bạn không thể tự thu hồi quyền Admin của mình." : error.message) : "Đã cập nhật quyền."); load();
  }
  if (!rows) return <p className="text-sm text-muted">Đang tải…</p>;
  const shown = rows.filter((u) => !q || `${u.email} ${u.display_name}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-3">
      <input className="input" placeholder="Tìm theo tên hoặc email" value={q} onChange={(e) => setQ(e.target.value)} />
      {msg && <p role="status" className="text-sm text-muted">{msg}</p>}
      <p className="text-sm text-muted">{rows.length} tài khoản • {rows.filter((u) => u.role === "admin").length} Admin</p>
      {shown.map((u) => (
        <div key={u.id} className="card flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
          <div className="min-w-0 flex-1"><div className="truncate font-medium">{u.display_name || "(chưa đặt tên)"} {u.id === session?.user.id && <span className="text-xs text-muted">(bạn)</span>}</div>
            <div className="truncate text-xs text-muted">{u.email} • tham gia {fmt(u.created_at)}</div>
            <div className="text-xs text-muted">Chuỗi {u.current_streak} ngày • {u.learned_words} từ đã học • {u.quizzes} bài đã nộp{u.last_active_date ? ` • học gần nhất ${u.last_active_date}` : ""}</div></div>
          <span className={`rounded px-1.5 text-xs ${u.role === "admin" ? "bg-flame/15 text-flame" : "bg-line text-muted"}`}>{u.role === "admin" ? "Admin" : "Người dùng"}</span>
          {u.id !== session?.user.id && <button className="text-brand underline" onClick={() => setRole(u, u.role === "admin" ? "user" : "admin")}>{u.role === "admin" ? "Thu hồi Admin" : "Cấp Admin"}</button>}
        </div>))}
    </div>
  );
}

// ============ LỊCH SỬ NHẬP ============
type LRow = { id: string; file_id: string | null; data_kind: string; rows_total: number; rows_imported: number; rows_skipped: number; rows_duplicate: number; note: string | null; imported_by: string | null; created_at: string };
export function ImportHistory() {
  const [rows, setRows] = useState<LRow[] | null>(null); const [who, setWho] = useState<Record<string, string>>({}); const [files, setFiles] = useState<Record<string, string>>({});
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("import_logs").select("*").order("created_at", { ascending: false }).limit(200);
      const r = (data as LRow[]) ?? []; setRows(r);
      setWho(await names(r.map((x) => x.imported_by), "profiles", "display_name")); setFiles(await names(r.map((x) => x.file_id), "uploaded_files", "file_name"));
    })();
  }, []);
  if (!rows) return <p className="text-sm text-muted">Đang tải…</p>;
  if (!rows.length) return <div className="card text-sm text-muted">Chưa có lần nhập nào.</div>;
  return (
    <ul className="space-y-2">{rows.map((r) => (
      <li key={r.id} className="card space-y-0.5 p-3 text-sm">
        <div className="font-medium">{files[r.file_id ?? ""] ?? (r.data_kind === "backup" ? "Sao lưu" : r.data_kind === "restore" ? "Khôi phục" : "(file đã bị xóa)")}</div>
        <div className="text-xs text-muted">{r.data_kind} • {who[r.imported_by ?? ""] ?? "?"} • {fmt(r.created_at)}</div>
        <div className="text-xs">Tổng {r.rows_total} • nhập/cập nhật {r.rows_imported} • bỏ qua {r.rows_skipped} • trùng {r.rows_duplicate}</div>
        {r.note && <div className="text-xs text-flame">{r.note}</div>}
      </li>))}</ul>
  );
}

// ============ SAO LƯU / KHÔI PHỤC ============
const BACKUP_TABLES = ["vocabulary_topics", "grammar_topics", "grammar_lessons", "extended_grammar_topics", "hsa_categories", "hsa_lessons", "passages", "mock_exams", "vocabulary", "questions", "question_options"];
type Backup = { version: 1; created_at: string; tables: Record<string, Record<string, unknown>[]> };
export function BackupRestore() {
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null);
  const [bk, setBk] = useState<Backup | null>(null); const [sure, setSure] = useState(false); const [log, setLog] = useState<string[]>([]);

  async function exportAll() {
    setBusy(true); setMsg("Đang sao lưu…");
    const out: Backup = { version: 1, created_at: new Date().toISOString(), tables: {} }; let total = 0;
    try {
      for (const t of BACKUP_TABLES) {
        const rows: Record<string, unknown>[] = [];
        for (let from = 0; ; from += 1000) {
          const { data, error } = await supabase.from(t).select("*").order("id").range(from, from + 999);
          if (error) throw new Error(`${t}: ${error.message}`);
          rows.push(...((data as Record<string, unknown>[]) ?? [])); if (!data || data.length < 1000) break;
        }
        out.tables[t] = rows; total += rows.length;
      }
      const url = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: "application/json" }));
      const a = document.createElement("a"); a.href = url; a.download = `lingua-sao-luu-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url);
      await supabase.from("import_logs").insert({ data_kind: "backup", rows_total: total, rows_imported: total, note: BACKUP_TABLES.map((t) => `${t}:${out.tables[t].length}`).join(", ") });
      setMsg(`Đã tải file sao lưu (${total.toLocaleString("vi-VN")} bản ghi).`);
    } catch (e) { setMsg("Sao lưu thất bại: " + (e as Error).message); }
    setBusy(false);
  }
  async function pick(f: File | undefined) {
    setBk(null); setSure(false); setLog([]); if (!f) return;
    try {
      const j = JSON.parse(await f.text()) as Backup;
      if (j.version !== 1 || !j.tables) throw new Error("bad");
      setBk(j); setMsg(null);
    } catch { setMsg("File không phải bản sao lưu hợp lệ của hệ thống này."); }
  }
  async function restore() {
    if (!bk) return; setBusy(true); const lines: string[] = []; let total = 0;
    for (const t of BACKUP_TABLES) {
      const rows = (bk.tables[t] ?? []).map((r) => ({ ...r, ...("import_file_id" in r ? { import_file_id: null } : {}) }));
      let ok = 0, bad = 0;
      for (let i = 0; i < rows.length; i += 300) {
        const { error } = await supabase.from(t).upsert(rows.slice(i, i + 300), { onConflict: "id" });
        if (error) { bad += Math.min(300, rows.length - i); lines.push(`${t}: ${error.message}`); } else ok += Math.min(300, rows.length - i);
      }
      total += ok; lines.push(`${t}: khôi phục ${ok}/${rows.length}${bad ? `, lỗi ${bad}` : ""}`); setLog([...lines]);
    }
    await supabase.from("import_logs").insert({ data_kind: "restore", rows_total: total, rows_imported: total, note: `Từ bản sao lưu ${bk.created_at}` });
    setBusy(false); setMsg("Hoàn tất khôi phục.");
  }
  return (
    <div className="space-y-4">
      <section className="card space-y-2"><h3 className="font-semibold">Sao lưu nội dung dùng chung</h3>
        <p className="text-sm text-muted">Tải về một file JSON gồm từ vựng, chủ đề, ngữ pháp, lý thuyết HSA, đoạn văn, đề thi, câu hỏi và phương án. Không gồm dữ liệu cá nhân của người dùng (tiến độ, yêu thích, kết quả).</p>
        <button className="btn-primary w-full" disabled={busy} onClick={exportAll}>Tải file sao lưu</button></section>
      <section className="card space-y-2"><h3 className="font-semibold">Khôi phục từ file sao lưu</h3>
        <p className="text-sm text-muted">Khôi phục chỉ <b>thêm hoặc ghi đè</b> theo mã của từng bản ghi, <b>không xóa</b> gì và không đụng đến tiến độ của người dùng. Dùng để lấy lại nội dung bị xóa hoặc sửa nhầm trong chính cơ sở dữ liệu này. Dữ liệu cá nhân đã bị xóa kèm theo (khi xóa từ hoặc câu hỏi) không thể khôi phục bằng cách này. Để chuyển sang project Supabase khác, dùng sao lưu của Supabase.</p>
        <input type="file" accept=".json,application/json" onChange={(e) => pick(e.target.files?.[0])} />
        {bk && (<div className="space-y-2 text-sm"><div>Bản sao lưu ngày {fmt(bk.created_at)}: {BACKUP_TABLES.map((t) => `${t} ${bk.tables[t]?.length ?? 0}`).join(" • ")}</div>
          <label className="flex items-center gap-2"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />Tôi hiểu các bản ghi trùng mã sẽ bị ghi đè bằng nội dung trong file</label>
          <button className="btn-primary w-full" disabled={!sure || busy} onClick={restore}>Khôi phục</button></div>)}
        {log.map((l, i) => <div key={i} className="text-xs text-muted">{l}</div>)}</section>
      {msg && <p role="status" className="text-sm text-muted">{msg}</p>}
      <p className="text-xs text-muted">Gợi ý: sao lưu trước mỗi lần nhập lớn hoặc xóa dữ liệu. Supabase cũng có sao lưu tự động của cơ sở dữ liệu (tùy gói dịch vụ).</p>
    </div>
  );
}
