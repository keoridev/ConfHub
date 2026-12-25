import { useState } from "react";
import { Link } from "react-router-dom";
import { Pencil, Plus, Trash2, Video } from "lucide-react";
import { toast } from "sonner";
import type { Section, Talk } from "~entities/talk/model/types";
import { apiClient, sectionInk, talksCount } from "~shared/lib";
import { apiError } from "~shared/lib/apiError";
import { animateMove, moved } from "~shared/lib/move";
import { roomLabel } from "~shared/lib/roomLabel";
import { ConfirmDialog, Dialog, Field } from "~shared/ui";
import { tabHref } from "../model/tabs";
import { sectionIdOf } from "../model/types";
import { IconButton, MoveButtons, TabHeader } from "./parts";

interface SectionsTabProps {
  sections: Section[];
  talks: Talk[];
  onChanged: () => Promise<unknown>;
}

const payload = (s: Pick<Section, "title" | "supervisor" | "meetingUrl">, sortOrder: number) => ({
  title: s.title.trim(),
  supervisor: s.supervisor?.trim() || undefined,
  meetingUrl: s.meetingUrl?.trim() || "",
  sortOrder,
});

export function SectionsTab({ sections, talks, onChanged }: SectionsTabProps) {
  const [editing, setEditing] = useState<Section | "new" | null>(null);
  const [deleting, setDeleting] = useState<Section | null>(null);
  // While the new order is being saved the list already shows it
  const [draft, setDraft] = useState<Section[] | null>(null);
  const list = draft ?? sections;
  const countOf = (s: Section) => talks.filter((t) => sectionIdOf(t) === s.id).length;

  const move = async (from: number, to: number) => {
    const next = moved(list, from, to);
    animateMove(() => setDraft(next));
    try {
      await Promise.all(
        next.map((s, i) => (s.sortOrder === i + 1 ? null : apiClient.patch(`/admin/sections/${s.id}`, payload(s, i + 1))))
      );
    } catch (err) {
      toast.error(apiError(err, "Порядок не сохранился. Попробуйте ещё раз."));
    }
    await onChanged();
    setDraft(null);
  };

  return (
    <>
      <TabHeader
        title="Секции"
        text="Направления, по которым участники подают доклады. В этом же порядке они стоят на главной странице, в программе и в форме заявки."
      >
        <button type="button" onClick={() => setEditing("new")} className="btn-gold">
          <Plus aria-hidden className="size-5" />
          Добавить секцию
        </button>
      </TabHeader>

      {list.length === 0 ? (
        <p className="bg-white rounded-2xl p-8 text-brand/85">
          Секций пока нет. Без них участники не смогут подать заявку: добавьте первую.
        </p>
      ) : (
        <ol className="bg-white rounded-2xl overflow-hidden divide-y divide-brand/12">
          {list.map((s, i) => {
            const count = countOf(s);
            return (
              <li
                key={s.id}
                className="relative bg-white pl-6 pr-2 sm:pr-4 py-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-2"
                style={draft ? { viewTransitionName: `section-${s.id}` } : undefined}
              >
                <span aria-hidden className="absolute left-0 inset-y-0 w-1.5" style={{ backgroundColor: sectionInk(s) }} />
                <div className="min-w-0 flex-1 basis-80">
                  <h2 className="font-semibold text-lg leading-snug">{s.title}</h2>
                  <p className="mt-1 text-brand/85">
                    {s.supervisor ? `Ответственный: ${s.supervisor}` : <span className="text-amber-800 font-semibold">Ответственный не указан</span>}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-brand/80">
                    <Link to={tabHref("talks", { section: String(s.id) })} className="underline underline-offset-4">
                      {count > 0 ? talksCount(count) : "Докладов нет"}
                    </Link>
                    {s.rooms && s.rooms.length > 0 && <span>{s.rooms.map((r) => roomLabel(r.name)).join(", ")}</span>}
                    {s.meetingUrl && (
                      <a href={s.meetingUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 underline underline-offset-4">
                        <Video aria-hidden className="size-4" />
                        Ссылка на трансляцию
                      </a>
                    )}
                  </p>
                </div>
                <div className="flex max-sm:-ml-3">
                  <MoveButtons name={s.title} index={i} count={list.length} disabled={draft !== null} onMove={(to) => move(i, to)} />
                  <IconButton label={`Изменить: ${s.title}`} onClick={() => setEditing(s)}>
                    <Pencil aria-hidden className="size-5" />
                  </IconButton>
                  <IconButton label={`Удалить: ${s.title}`} isDanger onClick={() => setDeleting(s)}>
                    <Trash2 aria-hidden className="size-5" />
                  </IconButton>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {editing && (
        <SectionForm
          section={editing === "new" ? null : editing}
          nextOrder={Math.max(0, ...sections.map((s) => s.sortOrder)) + 1}
          onClose={() => setEditing(null)}
          onChanged={onChanged}
        />
      )}
      {deleting && (
        <DeleteSection section={deleting} count={countOf(deleting)} onClose={() => setDeleting(null)} onChanged={onChanged} />
      )}
    </>
  );
}

function SectionForm({
  section,
  nextOrder,
  onClose,
  onChanged,
}: {
  section: Section | null;
  nextOrder: number;
  onClose: () => void;
  onChanged: () => Promise<unknown>;
}) {
  const [form, setForm] = useState({
    title: section?.title ?? "",
    supervisor: section?.supervisor ?? "",
    meetingUrl: section?.meetingUrl ?? "",
  });
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    if (!form.title.trim()) return setError("Напишите название секции");
    setIsSaving(true);
    setError("");
    try {
      if (section) await apiClient.patch(`/admin/sections/${section.id}`, payload(form, section.sortOrder));
      else await apiClient.post("/admin/sections", { conferenceId: 1, ...payload(form, nextOrder) });
      await onChanged();
      toast.success(section ? "Секция сохранена" : "Секция добавлена");
      onClose();
    } catch (err) {
      setError(apiError(err, "Секция не сохранилась. Попробуйте ещё раз."));
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      title={section ? "Изменить секцию" : "Новая секция"}
      onClose={onClose}
      isBusy={isSaving}
      onSubmit={save}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-line" disabled={isSaving}>
            Отмена
          </button>
          <button type="submit" className="btn-gold" disabled={isSaving}>
            {isSaving ? "Сохраняем…" : section ? "Сохранить" : "Добавить секцию"}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <Field label="Название">
          <input
            data-autofocus
            className="field"
            value={form.title}
            aria-invalid={Boolean(error) && !form.title.trim()}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Информационные технологии"
          />
        </Field>
        <Field label="Ответственный" hint="Имя увидят участники на главной странице.">
          <input
            className="field"
            value={form.supervisor}
            onChange={(e) => setForm({ ...form, supervisor: e.target.value })}
            placeholder="Фамилия, имя, отчество"
          />
        </Field>
        <Field label="Ссылка на трансляцию" hint="Google Meet, Zoom или Jitsi. Одна на всю секцию, для онлайн-докладчиков и зрителей.">
          <input
            type="url"
            className="field"
            value={form.meetingUrl}
            onChange={(e) => setForm({ ...form, meetingUrl: e.target.value })}
            placeholder="https://meet.google.com/…"
          />
        </Field>
        {error && (
          <p role="alert" className="font-semibold text-red-700">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}

function DeleteSection({
  section,
  count,
  onClose,
  onChanged,
}: {
  section: Section;
  count: number;
  onClose: () => void;
  onChanged: () => Promise<unknown>;
}) {
  const [isBusy, setIsBusy] = useState(false);
  const remove = async () => {
    setIsBusy(true);
    try {
      await apiClient.delete(`/admin/sections/${section.id}${count > 0 ? "?force=true" : ""}`);
      await onChanged();
      toast.success("Секция удалена");
      onClose();
    } catch (err) {
      toast.error(apiError(err, "Секция не удалилась. Попробуйте ещё раз."));
      setIsBusy(false);
    }
  };
  return (
    <ConfirmDialog
      title="Удалить секцию?"
      confirmLabel={count > 0 ? "Всё равно удалить" : "Удалить секцию"}
      busyLabel="Удаляем…"
      isBusy={isBusy}
      onConfirm={remove}
      onClose={onClose}
    >
      <p className="font-semibold text-brand">{section.title}</p>
      <p className="mt-3">
        {count > 0
          ? `В ней ${talksCount(count)}. Они останутся в базе, но без секции.`
          : "Докладов в ней нет, больше ничего не изменится."}
      </p>
    </ConfirmDialog>
  );
}
