/** Heading on the left, content on the right; one column on a phone */
export function Block({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="grid lg:grid-cols-[17rem_1fr] gap-x-12 gap-y-6">
      <div className="lg:sticky lg:top-24 self-start">
        <h2 className="font-display font-semibold text-2xl sm:text-3xl tracking-tight text-brand text-balance">{title}</h2>
        {note && <p className="mt-2 text-brand/80 leading-relaxed max-w-md">{note}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
