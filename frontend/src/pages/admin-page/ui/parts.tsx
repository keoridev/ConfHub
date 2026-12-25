import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

export function TabHeader({ title, text, children }: { title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="max-w-2xl">
        <h1 className="font-display font-semibold text-3xl sm:text-4xl tracking-[-0.03em]">{title}</h1>
        {text && <p className="mt-2 text-brand/85 leading-relaxed">{text}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
    </header>
  );
}

export function Panel({
  title,
  text,
  aside,
  children,
}: {
  title?: string;
  text?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="bg-white rounded-2xl p-5 sm:p-7">
      {title && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="max-w-2xl">
            <h2 className="font-display font-semibold text-xl sm:text-2xl tracking-tight">{title}</h2>
            {text && <p className="mt-1.5 text-brand/85 leading-relaxed">{text}</p>}
          </div>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export function IconButton({
  label,
  onClick,
  disabled,
  isDanger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  isDanger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`size-11 shrink-0 rounded-full flex items-center justify-center cursor-pointer transition-colors disabled:opacity-30 disabled:cursor-default ${
        isDanger ? "text-red-800 hover:bg-red-50" : "hover:bg-brand/10"
      }`}
    >
      {children}
    </button>
  );
}

/** Works with a mouse, a finger and a keyboard alike, unlike dragging */
export function MoveButtons({
  name,
  index,
  count,
  onMove,
  disabled,
}: {
  name: string;
  index: number;
  count: number;
  onMove: (to: number) => void;
  disabled?: boolean;
}) {
  return (
    <span className="flex shrink-0">
      <IconButton label={`Выше: ${name}`} disabled={disabled || index === 0} onClick={() => onMove(index - 1)}>
        <ArrowUp aria-hidden className="size-5" />
      </IconButton>
      <IconButton label={`Ниже: ${name}`} disabled={disabled || index === count - 1} onClick={() => onMove(index + 1)}>
        <ArrowDown aria-hidden className="size-5" />
      </IconButton>
    </span>
  );
}

/** The bar is there only while there is something to save */
export function SaveBar({
  isDirty,
  isSaving,
  error,
  onSave,
  onReset,
  children,
}: {
  isDirty: boolean;
  isSaving: boolean;
  error?: string | null;
  onSave: () => void;
  onReset: () => void;
  children?: ReactNode;
}) {
  if (!isDirty) return null;
  return (
    <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 z-20 rounded-2xl bg-brand-deep text-white px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 animate-in slide-in-from-bottom-4 fade-in duration-300">
      <p className="font-semibold" role="status">
        {error || "Изменения ещё не сохранены"}
      </p>
      <div className="flex flex-wrap gap-2.5">
        {children}
        <button type="button" onClick={onReset} disabled={isSaving} className="btn-on-dark min-h-11! px-4!">
          Отменить
        </button>
        <button type="button" onClick={onSave} disabled={isSaving || Boolean(error)} className="btn-gold min-h-11!">
          {isSaving ? "Сохраняем…" : "Сохранить"}
        </button>
      </div>
    </div>
  );
}
