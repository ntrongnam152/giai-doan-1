export default function ComingSoon({ title, phase, children }: { title: string; phase: string; children?: string }) {
  return (
    <div className="card">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted">Mục này sẽ được xây dựng ở {phase}. {children}</p>
    </div>
  );
}
