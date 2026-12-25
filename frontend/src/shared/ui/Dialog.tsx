import type { FormEvent, ReactNode } from "react";
import { X } from "lucide-react";
import { useDialog } from "~shared/lib/useDialog";

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Buttons at the bottom, always in sight */
  footer?: ReactNode;
  /** While something is being saved the window cannot be closed by accident */
  isBusy?: boolean;
  isWide?: boolean;
  /** Makes the window a form, so Enter saves it */
  onSubmit?: () => void;
}

/** One window for the whole site: a sheet from the bottom on a phone, a centred panel on a wide screen */
export function Dialog({ title, onClose, children, footer, isBusy = false, isWide = false, onSubmit }: DialogProps) {
  const close = () => !isBusy && onClose();
  const ref = useDialog<HTMLDivElement>(true, close);
  const Body = onSubmit ? "form" : "div";
  const submit = onSubmit && {
    noValidate: true,
    onSubmit: (e: FormEvent) => {
      e.preventDefault();
      onSubmit();
    },
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-brand-deep/45 flex items-end sm:items-center justify-center sm:p-6 animate-in fade-in duration-200"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${
          isWide ? "sm:max-w-3xl" : "sm:max-w-lg"
        } max-h-[92dvh] sm:max-h-[88vh] flex flex-col bg-white text-brand rounded-t-2xl sm:rounded-2xl outline-none animate-in slide-in-from-bottom-6 duration-300`}
      >
        <div className="px-5 sm:px-7 pt-5 pb-3 flex items-start justify-between gap-4">
          <h2 className="font-display font-semibold text-2xl tracking-tight text-balance">{title}</h2>
          <button
            type="button"
            onClick={close}
            aria-label="Закрыть"
            className="size-11 -mr-2 -mt-1 shrink-0 rounded-full hover:bg-brand/10 flex items-center justify-center cursor-pointer"
          >
            <X aria-hidden className="size-6" />
          </button>
        </div>
        <Body {...submit} className="min-h-0 flex flex-col">
          <div className="px-5 sm:px-7 pb-6 overflow-y-auto">{children}</div>
          {footer && (
            <div className="px-5 sm:px-7 py-4 border-t border-brand/15 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {footer}
            </div>
          )}
        </Body>
      </div>
    </div>
  );
}
