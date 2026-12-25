import { useState } from "react";
import { DoorOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Room, Talk } from "~entities/talk/model/types";
import { apiClient, talksCount } from "~shared/lib";
import { apiError } from "~shared/lib/apiError";
import { roomLabel } from "~shared/lib/roomLabel";
import { ConfirmDialog, Dialog, Field } from "~shared/ui";
import { IconButton, TabHeader } from "./parts";

interface RoomsTabProps {
  rooms: Room[];
  talks: Talk[];
  onChanged: () => Promise<unknown>;
}

export function RoomsTab({ rooms, talks, onChanged }: RoomsTabProps) {
  const [editing, setEditing] = useState<Room | "new" | null>(null);
  const [deleting, setDeleting] = useState<Room | null>(null);
  const countOf = (r: Room) => talks.filter((t) => t.room?.id === r.id).length;

  return (
    <>
      <TabHeader
        title="Аудитории"
        text="Отсюда жюри выбирает место для доклада. Чем больше аудиторий, тем больше докладов может идти одновременно."
      >
        <button type="button" onClick={() => setEditing("new")} className="btn-gold">
          <Plus aria-hidden className="size-5" />
          Добавить аудиторию
        </button>
      </TabHeader>

      {rooms.length === 0 ? (
        <p className="bg-white rounded-2xl p-8 text-brand/85">
          Аудиторий пока нет. Без них жюри не сможет поставить доклад в расписание: добавьте первую.
        </p>
      ) : (
        <ul className="grid sm:grid-cols-2 2xl:grid-cols-3 gap-3">
          {rooms.map((r) => (
            <li key={r.id} className="bg-white rounded-2xl pl-5 pr-2 py-3.5 flex items-center gap-3">
              <DoorOpen aria-hidden className="size-6 shrink-0" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold text-lg leading-snug break-words">{roomLabel(r.name)}</h2>
                <p className="text-sm text-brand/80">{countOf(r) > 0 ? talksCount(countOf(r)) : "Пока свободна"}</p>
              </div>
              <span className="flex shrink-0">
                <IconButton label={`Изменить: ${r.name}`} onClick={() => setEditing(r)}>
                  <Pencil aria-hidden className="size-5" />
                </IconButton>
                <IconButton label={`Удалить: ${r.name}`} isDanger onClick={() => setDeleting(r)}>
                  <Trash2 aria-hidden className="size-5" />
                </IconButton>
              </span>
            </li>
          ))}
        </ul>
      )}

      {editing && <RoomForm room={editing === "new" ? null : editing} onClose={() => setEditing(null)} onChanged={onChanged} />}
      {deleting && <DeleteRoom room={deleting} count={countOf(deleting)} onClose={() => setDeleting(null)} onChanged={onChanged} />}
    </>
  );
}

function RoomForm({ room, onClose, onChanged }: { room: Room | null; onClose: () => void; onChanged: () => Promise<unknown> }) {
  const [name, setName] = useState(room?.name ?? "");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    if (!name.trim()) return setError("Напишите название или номер аудитории");
    setIsSaving(true);
    setError("");
    try {
      if (room) await apiClient.patch(`/admin/rooms/${room.id}`, { name: name.trim() });
      else await apiClient.post("/admin/rooms", { conferenceId: 1, name: name.trim() });
      await onChanged();
      toast.success(room ? "Аудитория сохранена" : "Аудитория добавлена");
      onClose();
    } catch (err) {
      setError(apiError(err, "Аудитория не сохранилась. Попробуйте ещё раз."));
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      title={room ? "Изменить аудиторию" : "Новая аудитория"}
      onClose={onClose}
      isBusy={isSaving}
      onSubmit={save}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-line" disabled={isSaving}>
            Отмена
          </button>
          <button type="submit" className="btn-gold" disabled={isSaving}>
            {isSaving ? "Сохраняем…" : room ? "Сохранить" : "Добавить аудиторию"}
          </button>
        </>
      }
    >
      <Field label="Название или номер" hint={error ? undefined : "К номеру сайт сам добавит «Ауд.»"}>
        <input data-autofocus className="field" value={name} aria-invalid={Boolean(error)} onChange={(e) => setName(e.target.value)} placeholder="101" />
      </Field>
      {error && (
        <p role="alert" className="mt-2 font-semibold text-red-700">
          {error}
        </p>
      )}
    </Dialog>
  );
}

function DeleteRoom({
  room,
  count,
  onClose,
  onChanged,
}: {
  room: Room;
  count: number;
  onClose: () => void;
  onChanged: () => Promise<unknown>;
}) {
  const [isBusy, setIsBusy] = useState(false);
  const remove = async () => {
    setIsBusy(true);
    try {
      await apiClient.delete(`/admin/rooms/${room.id}${count > 0 ? "?force=true" : ""}`);
      await onChanged();
      toast.success("Аудитория удалена");
      onClose();
    } catch (err) {
      toast.error(apiError(err, "Аудитория не удалилась. Попробуйте ещё раз."));
      setIsBusy(false);
    }
  };
  return (
    <ConfirmDialog
      title="Удалить аудиторию?"
      confirmLabel={count > 0 ? "Всё равно удалить" : "Удалить аудиторию"}
      busyLabel="Удаляем…"
      isBusy={isBusy}
      onConfirm={remove}
      onClose={onClose}
    >
      <p className="font-semibold text-brand">{roomLabel(room.name)}</p>
      <p className="mt-3">
        {count > 0
          ? `В ней стоит ${talksCount(count)}. Они потеряют место и время и вернутся жюри в «Ждут решения».`
          : "Докладов в ней нет, расписание не изменится."}
      </p>
    </ConfirmDialog>
  );
}
