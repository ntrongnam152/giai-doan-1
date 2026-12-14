import type { FieldDef } from "../lib/import/model";
export default function FieldsForm({ fields, values, onChange, selects }: {
  fields: FieldDef[]; values: Record<string, string>; onChange: (k: string, v: string) => void; selects?: Record<string, string[]>;
}) {
  return (
    <div className="space-y-3">
      {fields.map((fd) => (
        <label key={fd.key} className="block text-sm">{fd.label}
          {selects?.[fd.key] ? (
            <select className="input mt-1" value={values[fd.key] ?? ""} onChange={(e) => onChange(fd.key, e.target.value)}>
              {!selects[fd.key].includes("") && <option value="">(để trống)</option>}
              {selects[fd.key].map((o) => <option key={o} value={o}>{o || "(để trống)"}</option>)}
            </select>
          ) : fd.area ? <textarea className="input mt-1 min-h-[80px] py-2" value={values[fd.key] ?? ""} onChange={(e) => onChange(fd.key, e.target.value)} />
            : <input className="input mt-1" value={values[fd.key] ?? ""} onChange={(e) => onChange(fd.key, e.target.value)} />}
        </label>
      ))}
    </div>
  );
}
