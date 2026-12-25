import type {
  FieldErrors,
  UseFormHandleSubmit,
  UseFormRegister,
  UseFormSetValue,
  UseFormWatch,
} from "react-hook-form";
import { Check, MapPin, Video } from "lucide-react";
import type { Section } from "~entities/talk/model/types";
import { getSectionMeta, sectionInk } from "~shared/lib";
import {
  ABSTRACT_MAX,
  ABSTRACT_MIN,
  KEYWORDS_MAX,
  KEYWORDS_MIN,
  TITLE_MAX_LENGTH,
  TITLE_MIN_LENGTH,
  parseKeywords,
  type CoAuthorItem,
  type SubmissionFormValues,
} from "../model/types";
import { AbstractInput } from "./AbstractInput";
import { CoAuthorsEditor } from "./CoAuthorsEditor";
import { KeywordsInput } from "./KeywordsInput";
import { SectionPicker } from "./SectionPicker";
import { TextField } from "./TextField";

interface SubmissionFormProps {
  register: UseFormRegister<SubmissionFormValues>;
  handleSubmit: UseFormHandleSubmit<SubmissionFormValues>;
  setValue: UseFormSetValue<SubmissionFormValues>;
  watch: UseFormWatch<SubmissionFormValues>;
  errors: FieldErrors<SubmissionFormValues>;
  sections: Section[];
  coAuthorsList: CoAuthorItem[];
  onAddCoAuthor: () => void;
  onRemoveCoAuthor: (id: string) => void;
  onUpdateCoAuthor: (id: string, field: keyof CoAuthorItem, value: string) => void;
  onSubmit: (values: SubmissionFormValues) => void;
  isPending: boolean;
  isEditing: boolean;
  /** Leaves the form; absent when there is nowhere to go back to */
  onCancel?: () => void;
}

/** Order of the fields on the page, used to jump to the first one with a problem */
const FIELD_ORDER = ["title", "sectionId", "meetingUrl", "keywords", "abstract", "authorEmail"] as const;

const goToField = (name: string) => {
  const el = document.getElementById(`f-${name}`) || document.getElementById(`field-${name}`);
  if (!el) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
  el.focus({ preventScroll: true });
};

export function SubmissionForm({
  register,
  handleSubmit,
  setValue,
  watch,
  errors,
  sections,
  coAuthorsList,
  onAddCoAuthor,
  onRemoveCoAuthor,
  onUpdateCoAuthor,
  onSubmit,
  isPending,
  isEditing,
  onCancel,
}: SubmissionFormProps) {
  const title = watch("title") || "";
  const sectionId = watch("sectionId") || "";
  const format = watch("format") || "offline";
  const keywords = watch("keywords") || "";
  const abstract = watch("abstract") || "";
  const speaker = watch("speakerName") || "";
  const group = watch("gradeOrGroup") || "";
  const section = sections.find((s) => String(s.id) === sectionId);

  const wordCount = parseKeywords(keywords).length;
  const required = [
    { name: "title", label: "Тема", done: title.trim().length >= TITLE_MIN_LENGTH && title.length <= TITLE_MAX_LENGTH },
    { name: "sectionId", label: "Секция", done: !!sectionId },
    { name: "keywords", label: "Ключевые слова", done: wordCount >= KEYWORDS_MIN && wordCount <= KEYWORDS_MAX },
    { name: "abstract", label: "Аннотация", done: abstract.length >= ABSTRACT_MIN && abstract.length <= ABSTRACT_MAX },
  ];
  const left = required.filter((f) => !f.done);
  const buttonText = isPending ? "Сохраняем…" : isEditing ? "Сохранить изменения" : "Дальше, к файлу";

  const submit = handleSubmit(onSubmit, (found) => {
    const first = FIELD_ORDER.find((name) => found[name]);
    if (first) goToField(first);
  });

  return (
    <form onSubmit={submit} noValidate className="grid lg:grid-cols-[1fr_20rem] gap-6 lg:gap-8 items-start">
      <div className="space-y-5 min-w-0">
        <Part title="О чём доклад">
          <div>
            <label htmlFor="f-title" className="block font-bold mb-2">
              Тема
            </label>
            <textarea
              id="f-title"
              rows={2}
              aria-invalid={!!errors.title}
              onKeyDown={(e) => {
                // A title is one paragraph: Enter must not insert a line break
                if (e.key === "Enter") e.preventDefault();
              }}
              placeholder="Например, нейросетевая модель для классификации текстов"
              {...register("title")}
              className="field field-sizing-content text-lg leading-relaxed resize-none"
            />
            {errors.title && <p className="text-sm text-red-700 font-semibold mt-1.5">{errors.title.message}</p>}
          </div>

          <SectionPicker
            sections={sections}
            value={sectionId}
            onChange={(id) => setValue("sectionId", id, { shouldValidate: true })}
            error={errors.sectionId?.message}
          />

          <KeywordsInput
            value={keywords}
            onChange={(v) => setValue("keywords", v, { shouldValidate: !!errors.keywords, shouldDirty: true })}
            error={errors.keywords?.message}
          />
          <AbstractInput registration={register("abstract")} length={abstract.length} error={errors.abstract?.message} />
        </Part>

        <Part title="Кто выступает" note="Имя и группу мы взяли из вашего профиля.">
          <div className="grid sm:grid-cols-2 gap-5">
            <TextField label="Докладчик" autoComplete="name" registration={register("speakerName")} placeholder="Фамилия Имя Отчество" />
            <TextField label="Группа или должность" registration={register("gradeOrGroup")} placeholder="ИС-22" />
            <TextField label="Учебное заведение" autoComplete="organization" registration={register("university")} placeholder="МУИТ" />
            <TextField label="Научный руководитель" registration={register("supervisor")} placeholder="проф. Касымов А.Т." />
            <TextField
              label="Почта для связи"
              type="email"
              inputMode="email"
              autoComplete="email"
              registration={register("authorEmail")}
              error={errors.authorEmail?.message}
              hint="Её увидят только жюри и оргкомитет."
            />
          </div>
          <CoAuthorsEditor
            coAuthorsList={coAuthorsList}
            onAdd={onAddCoAuthor}
            onRemove={onRemoveCoAuthor}
            onUpdate={onUpdateCoAuthor}
          />
        </Part>

        <Part title="Как будете выступать">
          <fieldset>
            <legend className="sr-only">Как будете выступать</legend>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { id: "offline", label: "В аудитории", icon: MapPin },
                  { id: "online", label: "Онлайн", icon: Video },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <label
                  key={id}
                  className={`min-h-14 px-4 flex items-center gap-3 rounded-xl font-bold cursor-pointer transition-colors has-focus-visible:ring-4 has-focus-visible:ring-brand/25 ${
                    format === id ? "bg-brand text-white" : "bg-brand/8 hover:bg-brand/14"
                  }`}
                >
                  <input
                    type="radio"
                    name="talk-format"
                    checked={format === id}
                    onChange={() => setValue("format", id, { shouldValidate: true })}
                    className="sr-only"
                  />
                  <Icon aria-hidden className="size-5 shrink-0" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          {format === "online" && (
            <TextField
              label="Ссылка на встречу, если она уже есть"
              type="url"
              inputMode="url"
              registration={register("meetingUrl")}
              error={errors.meetingUrl?.message}
              hint="Если ссылку даст оргкомитет, оставьте пустым: появится общая ссылка секции."
              placeholder="https://meet.google.com/..."
            />
          )}
        </Part>
      </div>

      {/* Shows the result while it is being typed and what is still missing */}
      <aside className="hidden lg:block sticky top-20 space-y-6">
        <div>
          <p className="mb-2 text-brand/80">Так доклад увидят в программе</p>
          <div className="relative bg-white rounded-xl overflow-hidden pl-6 pr-4 py-4">
            <span
              aria-hidden
              className="absolute left-0 inset-y-0 w-1.5 transition-colors duration-300"
              style={{ backgroundColor: section ? sectionInk(section) : "color-mix(in oklab, var(--brand) 25%, transparent)" }}
            />
            <p className={`font-display font-semibold leading-snug tracking-tight break-words line-clamp-6 ${title.trim() ? "" : "text-brand/65"}`}>
              {title.trim() || "Тема доклада"}
            </p>
            <p className="mt-1 text-brand/85 break-words">{[speaker || "Докладчик", group].filter(Boolean).join(", ")}</p>
            <p className="mt-2 text-sm font-semibold" style={section && { color: sectionInk(section) }}>
              {section ? getSectionMeta(section.title).shortTitle : "Секция"}
            </p>
          </div>
        </div>
        <ul className="space-y-1">
          {required.map((f) => (
            <li key={f.name}>
              <button
                type="button"
                onClick={() => goToField(f.name)}
                className="min-h-10 flex items-center gap-3 cursor-pointer hover:underline underline-offset-4"
              >
                <span
                  aria-hidden
                  className={`size-6 rounded-full flex items-center justify-center transition-colors duration-300 ${
                    f.done ? "bg-brand text-white" : "border-[1.5px] border-brand/45"
                  }`}
                >
                  {f.done && <Check className="size-4" strokeWidth={3} />}
                </span>
                {f.label}
                <span className="sr-only">{f.done ? ", заполнено" : ", не заполнено"}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="space-y-2">
          <button type="submit" disabled={isPending} className="btn-gold w-full">
            {buttonText}
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel} className="btn-line w-full">
              {isEditing ? "Не сохранять" : "К моим заявкам"}
            </button>
          )}
        </div>
      </aside>

      <div className="lg:hidden sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 z-20 -mx-4 sm:mx-0 bg-white border-t border-brand/15 p-3 sm:rounded-t-2xl shadow-[0_-12px_24px_-16px_rgb(0_0_0/25%)]">
        {left.length > 0 && (
          <p className="mb-2 text-sm">
            Осталось:{" "}
            {left.map((f, i) => (
              <span key={f.name}>
                <button type="button" onClick={() => goToField(f.name)} className="font-bold underline underline-offset-4 cursor-pointer">
                  {f.label.toLowerCase()}
                </button>
                {i < left.length - 1 && ", "}
              </span>
            ))}
          </p>
        )}
        <div className="flex gap-2">
          {onCancel && (
            <button type="button" onClick={onCancel} className="btn-line px-4!">
              Назад
            </button>
          )}
          <button type="submit" disabled={isPending} className="btn-gold flex-1">
            {buttonText}
          </button>
        </div>
      </div>
    </form>
  );
}

function Part({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-2xl p-5 sm:p-8 space-y-7">
      <div>
        <h2 className="font-display font-semibold text-2xl tracking-tight">{title}</h2>
        {note && <p className="mt-1 text-brand/80">{note}</p>}
      </div>
      {children}
    </section>
  );
}
