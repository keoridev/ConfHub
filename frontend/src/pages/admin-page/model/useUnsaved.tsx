import { useEffect } from "react";
import { useBlocker } from "react-router-dom";
import { ConfirmDialog } from "~shared/ui";

/** Asks before leaving a form with unsaved changes; render what it returns */
export function useUnsaved(isDirty: boolean) {
  const blocker = useBlocker(({ currentLocation: from, nextLocation: to }) =>
    isDirty && from.pathname + from.search !== to.pathname + to.search
  );
  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  return blocker.state === "blocked" ? (
    <ConfirmDialog
      title="Уйти без сохранения?"
      confirmLabel="Уйти"
      onConfirm={() => blocker.proceed()}
      onClose={() => blocker.reset()}
    >
      Вы изменили настройки, но не сохранили их. Если уйти, изменения пропадут.
    </ConfirmDialog>
  ) : null;
}
