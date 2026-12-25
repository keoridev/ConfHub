import { ConfirmDialog } from "./ConfirmDialog";

interface ConfirmLogoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  userName?: string;
  userRole?: string;
}

export function ConfirmLogoutModal({ isOpen, onClose, onConfirm, userName, userRole }: ConfirmLogoutModalProps) {
  if (!isOpen) return null;
  return (
    <ConfirmDialog title="Выйти из аккаунта?" confirmLabel="Выйти" isDanger={false} onConfirm={onConfirm} onClose={onClose}>
      {userName && <p className="font-semibold text-brand">{userName}</p>}
      {userRole && <p className="text-brand/80">{userRole}</p>}
      <p className="mt-3">Чтобы войти снова, понадобятся логин и пароль.</p>
    </ConfirmDialog>
  );
}
