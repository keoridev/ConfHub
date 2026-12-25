import { ConfirmDialog } from "./ConfirmDialog";

interface ConfirmDeleteTalkModalProps {
  isOpen: boolean;
  talkTitle?: string;
  speakerName?: string;
  sectionTitle?: string;
  isPending?: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDeleteTalkModal({
  isOpen,
  talkTitle,
  speakerName,
  sectionTitle,
  isPending,
  onClose,
  onConfirm,
}: ConfirmDeleteTalkModalProps) {
  if (!isOpen) return null;
  return (
    <ConfirmDialog
      title="Удалить заявку?"
      confirmLabel="Удалить навсегда"
      busyLabel="Удаляем…"
      isBusy={isPending}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <p className="font-semibold text-brand break-words">{talkTitle || "Доклад"}</p>
      <p className="text-brand/80">{[speakerName, sectionTitle].filter(Boolean).join(", ")}</p>
      <p className="mt-4">
        Доклад исчезнет из программы, вместе с ним удалятся файл работы и напоминания. Вернуть его будет нельзя.
      </p>
    </ConfirmDialog>
  );
}
