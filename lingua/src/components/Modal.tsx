import type { ReactNode } from "react";
export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center" role="dialog" aria-modal="true">
      <div className="max-h-[92%] w-full max-w-2xl space-y-3 overflow-y-auto rounded-t-2xl bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] md:rounded-2xl">
        <div className="flex items-center justify-between"><h3 className="text-lg font-semibold">{title}</h3><button className="p-2" onClick={onClose} aria-label="Đóng">✕</button></div>
        {children}
      </div>
    </div>
  );
}
