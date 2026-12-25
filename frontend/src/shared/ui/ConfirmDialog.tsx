import type { ReactNode } from "react";
import { Dialog } from "./Dialog";

interface ConfirmDialogProps {
  title: string;
  children: ReactNode;
  /** Says exactly what will happen: «Удалить секцию» */
  confirmLabel: string;
  busyLabel?: string;
  isBusy?: boolean;
  isDanger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  busyLabel = "Подождите…",
  isBusy,
  isDanger = true,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Dialog
      title={title}
      onClose={onClose}
      isBusy={isBusy}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={isBusy} className="btn-line">
            Отмена
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isBusy}
            className={`btn-brand ${isDanger ? "bg-red-700! hover:bg-red-800!" : ""}`}
          >
            {isBusy ? busyLabel : confirmLabel}
          </button>
        </>
      }
    >
      <div className="leading-relaxed text-brand/90">{children}</div>
    </Dialog>
  );
}
