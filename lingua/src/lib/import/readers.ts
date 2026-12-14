export type Table = { name: string; rows: string[][] };
export type Source = { name: string; ext: string; size: number; file: File; lines: string[]; tables: Table[]; warnings: string[]; fatal: string | null };

const clean = (s: unknown) => String(s ?? "").replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").trim();

/** Dòng có dấu phân cách | hoặc tab liên tiếp được coi là một bảng. */
function delimitedTable(lines: string[]): Table | null {
  const rows: string[][] = [];
  for (const l of lines) {
    const parts = l.includes("\t") ? l.split("\t") : l.includes("|") ? l.split("|") : null;
    if (parts && parts.length >= 2) rows.push(parts.map(clean));
  }
  return rows.length >= 2 ? { name: "Dòng có dấu phân cách (| hoặc tab)", rows } : null;
}

export async function readSource(file: File): Promise<Source> {
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  const s: Source = { name: file.name, ext, size: file.size, file, lines: [], tables: [], warnings: [], fatal: null };
  try {
    if (ext === "csv") {
      const Papa = (await import("papaparse")).default;
      const text = (await file.text()).replace(/^\uFEFF/, "");
      if (text.includes("\uFFFD")) s.warnings.push("File có ký tự lỗi mã hóa. Hãy lưu CSV với mã hóa UTF-8 rồi tải lại.");
      const r = Papa.parse<string[]>(text, { skipEmptyLines: "greedy" });
      s.tables.push({ name: "CSV", rows: r.data.map((row) => row.map(clean)) });
    } else if (ext === "xlsx" || ext === "xls") {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
      for (const name of wb.SheetNames) {
        const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, raw: false, blankrows: false, defval: "" });
        const t = rows.map((r) => r.map(clean)).filter((r) => r.some((c) => c));
        if (t.length) s.tables.push({ name: `Sheet “${name}”`, rows: t });
      }
      if (wb.SheetNames.length > 1) s.warnings.push(`File có ${wb.SheetNames.length} sheet. Chọn sheet cần nhập ở mục “Bảng dữ liệu”.`);
    } else if (ext === "txt") {
      s.lines = (await file.text()).replace(/^\uFEFF/, "").split(/\r?\n/).map(clean).filter(Boolean);
    } else if (ext === "docx") {
      const mammoth = (await import("mammoth/mammoth.browser")).default;
      const res = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
      res.messages.slice(0, 5).forEach((m) => s.warnings.push(`Word: ${m.message}`));
      const doc = new DOMParser().parseFromString(res.value, "text/html");
      if (doc.querySelector("img")) s.warnings.push("Tài liệu có hình ảnh. Hình ảnh không được nhập, hãy kiểm tra các câu có hình.");
      let warnedList = false;
      for (const el of Array.from(doc.body.children)) {
        const tag = el.tagName.toLowerCase();
        if (tag === "table") {
          const rows = Array.from(el.querySelectorAll("tr")).map((tr) => Array.from(tr.children).map((td) => clean(td.textContent)));
          s.tables.push({ name: `Bảng ${s.tables.length + 1} trong tài liệu`, rows });
          rows.forEach((r) => s.lines.push(r.join(" | ")));
        } else if (tag === "ol" || tag === "ul") {
          if (tag === "ol" && !warnedList) { s.warnings.push("Tài liệu có danh sách tự đánh số của Word: số thứ tự và chữ A, B, C, D tự động có thể không được giữ. Hãy kiểm tra kỹ bản xem trước."); warnedList = true; }
          Array.from(el.children).forEach((li, i) => s.lines.push((tag === "ol" ? `${i + 1}. ` : "- ") + clean(li.textContent)));
        } else {
          el.querySelectorAll("br").forEach((b) => b.replaceWith("\n"));
          (el.textContent ?? "").split("\n").map(clean).filter(Boolean).forEach((l) => s.lines.push(l));
        }
      }
    } else if (ext === "pdf") {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.js?url")).default;
      const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
      let chars = 0;
      for (let p = 1; p <= pdf.numPages; p++) {
        const tc = await (await pdf.getPage(p)).getTextContent();
        type It = { str: string; x: number; y: number; w: number };
        const items: It[] = (tc.items as { str?: string; transform: number[]; width: number }[])
          .filter((i) => i.str && i.str.trim()).map((i) => ({ str: i.str!, x: i.transform[4], y: i.transform[5], w: i.width }));
        items.sort((a, b) => (Math.abs(a.y - b.y) > 3 ? b.y - a.y : a.x - b.x));
        let cur: It[] = [];
        const flush = () => {
          if (!cur.length) return;
          let line = "";
          cur.forEach((it, k) => {
            if (k > 0) { const gap = it.x - (cur[k - 1].x + cur[k - 1].w); line += gap > 14 ? "\t" : gap > 1 ? " " : ""; }
            line += it.str;
          });
          const t = clean(line); chars += t.length; if (t) s.lines.push(t); cur = [];
        };
        for (const it of items) { if (cur.length && Math.abs(cur[0].y - it.y) > 3) flush(); cur.push(it); }
        flush();
      }
      if (chars === 0) s.fatal = "Không có chữ nào trong PDF. Đây có vẻ là PDF dạng ảnh scan. Hệ thống không OCR nên không thể trích xuất. Hãy dùng bản PDF có chữ hoặc nhập bằng DOCX, XLSX, CSV.";
      else if (chars / pdf.numPages < 40) s.warnings.push("PDF có rất ít chữ, nhiều khả năng là ảnh scan. Kết quả trích xuất có thể thiếu hoặc sai. Không nên tin nếu chưa kiểm tra kỹ.");
      s.warnings.push("PDF khó giữ nguyên bảng biểu và có thể lẫn số trang, đầu trang. Hãy kiểm tra thứ tự câu hỏi trong bản xem trước.");
    } else {
      s.fatal = `Định dạng .${ext} chưa được hỗ trợ. Chỉ hỗ trợ PDF, DOCX, XLSX, CSV, TXT.`;
    }
  } catch {
    s.fatal = "Không đọc được file. File có thể bị hỏng, có mật khẩu hoặc sai định dạng.";
  }
  if (!s.fatal) {
    const d = delimitedTable(s.lines);
    if (d) s.tables.push(d);
    if (!s.lines.length && !s.tables.length) s.fatal = "File không có nội dung văn bản nào để nhập.";
  }
  return s;
}
