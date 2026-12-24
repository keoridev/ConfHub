import type {
  FieldErrors,
  UseFormHandleSubmit,
  UseFormRegister,
  UseFormSetValue,
  UseFormWatch,
} from "react-hook-form";
import { Check, GraduationCap, Mail, MapPin, School, User as UserIcon, UserCheck, Video } from "lucide-react";
import type { Section } from "~entities/talk/model/types";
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
  onCancelEdit: () => void;
}

/** Order of the fields on the page, used to jump to the first one with a problem */
const FIELD_ORDER = ["title", "sectionId", "meetingUrl", "authorEmail", "keywords", "abstract"] as const;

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
  onCancelEdit,
}: SubmissionFormProps) {
  const title = watch("title") || "";
  const sectionId = watch("sectionId") || "";
  const format = watch("format") || "offline";
  const keywords = watch("keywords") || "";
  const abstract = watch("abstract") || "";

  const wordCount = parseKeywords(keywords).length;
  const required = [
    { name: "title", label: "Тема", done: title.trim().length >= TITLE_MIN_LENGTH && title.length <= TITLE_MAX_LENGTH },
    { name: "sectionId", label: "Секция", done: !!sectionId },
    { name: "keywords", label: "Ключевые слова", done: wordCount >= KEYWORDS_MIN && wordCount <= KEYWORDS_MAX },
    { name: "abstract", label: "Аннотация", done: abstract.length >= ABSTRACT_MIN && abstract.length <= ABSTRACT_MAX },
  ];
  const left = required.filter((f) => !f.done);

  const submit = handleSubmit(onSubmit, (found) => {
    const first = FIELD_ORDER.find((name) => found[name]);
    if (first) goToField(first);
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Block title="О докладе">
        <div>
          <label htmlFor="f-title" className="block text-sm font-bold text-[#1a4d3e] mb-1.5">
            Тема доклада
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
            className={`w-full field-sizing-content min-h-[3.25rem] px-4 py-3 rounded-xl bg-white border text-base font-semibold text-[#1a4d3e] placeholder:font-normal placeholder:text-[#1a4d3e]/50 leading-relaxed resize-none focus:outline-none focus:border-[#1a4d3e] focus:ring-3 focus:ring-[#1a4d3e]/15 ${
              errors.title ? "border-red-600" : "border-[#1a4d3e]/30"
            }`}
          />
          {errors.title && <p className="text-xs text-red-700 font-semibold mt-1.5">{errors.title.message}</p>}
        </div>

        <SectionPicker
          sections={sections}
          value={sectionId}
          onChange={(id) => setValue("sectionId", id, { shouldValidate: true })}
          error={errors.sectionId?.message}
        />

        <fieldset>
          <legend className="text-sm font-bold text-[#1a4d3e] mb-1.5">Как будете выступать</legend>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { id: "offline", label: "В аудитории", icon: MapPin },
                { id: "online", label: "Онлайн", icon: Video },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <label
                key={id}
                className={`flex items-center gap-2.5 px-3.5 py-3 rounded-xl border-2 text-sm font-bold text-[#1a4d3e] cursor-pointer has-focus-visible:ring-3 has-focus-visible:ring-[#1a4d3e]/25 ${
                  format === id ? "border-[#1a4d3e] bg-[#1a4d3e]/5" : "border-[#1a4d3e]/20 hover:border-[#1a4d3e]/45"
                }`}
              >
                <input
                  type="radio"
                  name="talk-format"
                  checked={format === id}
                  onChange={() => setValue("format", id, { shouldValidate: true })}
                  className="sr-only"
                />
                <Icon aria-hidden className="size-4 shrink-0" />
                {label}
              </label>
            ))}
          </div>
          {format === "online" && (
            <div className="mt-4">
              <TextField
                label="Ссылка на встречу (по желанию)"
                icon={Video}
                type="url"
                inputMode="url"
                registration={register("meetingUrl")}
                error={errors.meetingUrl?.message}
                hint="Если ссылку даст оргкомитет, оставьте пустым: появится общая ссылка секции."
                placeholder="https://meet.google.com/..."
              />
            </div>
          )}
        </fieldset>
      </Block>

      <Block title="Авторы" note="Имя и группу мы взяли из вашего профиля. Проверьте и дополните.">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <TextField label="Докладчик" icon={UserIcon} autoComplete="name" registration={register("speakerName")} placeholder="Фамилия Имя Отчество" />
          <TextField label="Учебное заведение или организация" icon={School} autoComplete="organization" registration={register("university")} placeholder="МУИТ" />
          <TextField label="Группа или должность" icon={GraduationCap} registration={register("gradeOrGroup")} placeholder="ИС-22" />
          <TextField label="Научный руководитель" icon={UserCheck} registration={register("supervisor")} placeholder="проф. Касымов А.Т." />
          <TextField
            label="Почта для связи"
            icon={Mail}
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
      </Block>

      <Block title="Содержание">
        <KeywordsInput
          value={keywords}
          onChange={(v) => setValue("keywords", v, { shouldValidate: true, shouldDirty: true })}
          error={errors.keywords?.message}
        />
        <AbstractInput registration={register("abstract")} length={abstract.length} error={errors.abstract?.message} />
      </Block>

      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 z-20 bg-white border border-[#1a4d3e]/25 rounded-2xl p-3 sm:p-4 shadow-lg shadow-[#1a4d3e]/10 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 min-w-0 text-sm text-[#1a4d3e]">
          {left.length === 0 ? (
            <p className="font-bold flex items-center gap-2">
              <Check aria-hidden className="size-4 text-emerald-700" />
              Всё обязательное заполнено
            </p>
          ) : (
            <p className="leading-relaxed">
              Осталось заполнить:{" "}
              {left.map((f, i) => (
                <span key={f.name}>
                  <button
                    type="button"
                    onClick={() => goToField(f.name)}
                    className="font-bold underline underline-offset-4 cursor-pointer"
                  >
                    {f.label.toLowerCase()}
                  </button>
                  {i < left.length - 1 && ", "}
                </span>
              ))}
            </p>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          {isEditing && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="px-4 py-3 rounded-xl border border-[#1a4d3e]/30 text-[#1a4d3e] text-sm font-bold cursor-pointer hover:bg-[#1a4d3e]/6"
            >
              Отменить
            </button>
          )}
          <button
            type="submit"
            disabled={isPending}
            className="flex-1 sm:flex-none px-6 py-3 rounded-xl bg-[#1a4d3e] hover:bg-[#143d31] disabled:opacity-60 text-white text-sm font-bold cursor-pointer disabled:cursor-default"
          >
            {isPending ? "Сохраняем…" : isEditing ? "Сохранить изменения" : "Подать заявку"}
          </button>
        </div>
      </div>
    </form>
  );
}

function Block({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-[#1a4d3e]/20 rounded-2xl p-4 sm:p-7 space-y-6">
      <div>
        <h2 className="text-lg font-bold text-[#1a4d3e]">{title}</h2>
        {note && <p className="text-sm text-[#1a4d3e]/75 mt-0.5">{note}</p>}
      </div>
      {children}
    </section>
  );
}
