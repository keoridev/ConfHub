import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronDown, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  BLOCKS,
  THEMES,
  dayStart,
  formatPeriod,
  useConferencePage,
  useSaveConferencePageMutation,
  type ConferencePage,
} from "~entities/conference";
import type { Section, Talk } from "~entities/talk/model/types";
import { plural } from "~shared/lib";
import { apiError } from "~shared/lib/apiError";
import { animateMove, moved } from "~shared/lib/move";
import { Dialog, Field } from "~shared/ui";
import { ConferenceView } from "~widgets/conference-view";
import { tabHref } from "../model/tabs";
import { useUnsaved } from "../model/useUnsaved";
import { IconButton, MoveButtons, Panel, SaveBar, TabHeader } from "./parts";

type ListKey = "stages" | "organizers";

const DAY = 24 * 60 * 60 * 1000;
const shift = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((dayStart(b) - dayStart(a)) / DAY);

function problem(p: ConferencePage): string | null {
  if (!p.name.trim()) return "Напишите название конференции";
  if (!p.shortName.trim()) return "Напишите короткое название";
  if (!p.startsOn || !p.endsOn || !p.startTime) return "Укажите даты и время открытия";
  if (p.endsOn < p.startsOn) return "Конференция не может закончиться раньше, чем началась";
  if (p.organizers.some((o) => !o.name.trim())) return "У каждого организатора должно быть название";
  for (const s of p.stages) {
    if (!s.title.trim()) return "У каждого этапа должно быть название";
    if (!s.from || !s.to) return `Укажите даты этапа «${s.title}»`;
    if (s.to < s.from) return `Этап «${s.title}» заканчивается раньше, чем начинается`;
  }
  return null;
}

/** Everything visitors read about the conference, with the real page beside it */
export function PageTab({ sections, talks }: { sections: Section[]; talks: Talk[] }) {
  const { page, conferenceId, isLoading } = useConferencePage();
  const save = useSaveConferencePageMutation();
  const [form, setForm] = useState(page);
  // Opened items must stay open when the list is reordered, so each one keeps its own key
  const nextKey = useRef(0);
  const newKeys = (list: unknown[]) => list.map(() => nextKey.current++);
  const [keys, setKeys] = useState(() => ({ stages: newKeys(page.stages), organizers: newKeys(page.organizers) }));
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const isDirty = JSON.stringify(form) !== JSON.stringify(page);
  const guard = useUnsaved(isDirty);

  const reset = () => {
    setForm(page);
    setKeys({ stages: newKeys(page.stages), organizers: newKeys(page.organizers) });
  };
  useEffect(reset, [page]);

  const set = <K extends keyof ConferencePage>(key: K, value: ConferencePage[K]) => setForm((f) => ({ ...f, [key]: value }));
  const error = problem(form);
  // Public visitors do not see talks that are not approved, so the preview does not either
  const approved = useMemo(() => talks.filter((t) => t.status === "approved"), [talks]);
  const isPreviewable = Boolean(form.startsOn && form.endsOn && form.startTime && form.stages.every((s) => s.from && s.to));
  const preview = isPreviewable ? (
    <Preview page={form} sections={sections} talks={approved} />
  ) : (
    <p className="p-6">Заполните все даты, и здесь снова появится страница.</p>
  );

  const submit = async () => {
    if (!conferenceId || error) return;
    try {
      await save.mutateAsync({ conferenceId, page: form });
      toast.success("Сохранено. На сайте уже новый вид.");
    } catch (err) {
      toast.error(apiError(err, "Не сохранилось. Проверьте связь и попробуйте ещё раз."));
    }
  };

  const text = (key: "kind" | "name" | "shortName" | "venue" | "city" | "dedication", max: number, placeholder?: string) => (
    <input className="field" value={form[key]} maxLength={max} placeholder={placeholder} onChange={(e) => set(key, e.target.value)} />
  );
  const setItem = <K extends ListKey>(key: K, i: number, patch: Partial<ConferencePage[K][number]>) =>
    set(key, form[key].map((item, j) => (j === i ? { ...item, ...patch } : item)) as ConferencePage[K]);
  const moveItem = (key: ListKey, from: number, to: number) => {
    setForm((f) => ({ ...f, [key]: moved<unknown>(f[key], from, to) }));
    setKeys((k) => ({ ...k, [key]: moved(k[key], from, to) }));
  };
  const removeItem = (key: ListKey, i: number) => {
    setForm((f) => ({ ...f, [key]: f[key].filter((_, j) => j !== i) }));
    setKeys((k) => ({ ...k, [key]: k[key].filter((_, j) => j !== i) }));
  };
  const addItem = <K extends ListKey>(key: K, item: ConferencePage[K][number]) => {
    setForm((f) => ({ ...f, [key]: [...f[key], item] }));
    setKeys((k) => ({ ...k, [key]: [...k[key], nextKey.current++] }));
  };

  const shifted = form.startsOn && page.startsOn ? daysBetween(page.startsOn, form.startsOn) : 0;
  const areStagesOld = shifted !== 0 && form.stages.some((s, i) => s.from === page.stages[i]?.from && s.to === page.stages[i]?.to);

  if (isLoading) return <div role="status" aria-label="Загрузка" className="h-96 rounded-2xl bg-white animate-pulse" />;

  return (
    <>
      <TabHeader
        title="Тексты и вид"
        text="Здесь меняется всё, что посетители видят на главной странице. Правки сразу показаны в предпросмотре, а на сайт попадают после сохранения."
      >
        <button type="button" onClick={() => setIsPreviewOpen(true)} className="btn-line min-[88rem]:hidden">
          <Eye aria-hidden className="size-5" />
          Посмотреть страницу
        </button>
      </TabHeader>

      <div className="grid min-[88rem]:grid-cols-[minmax(0,1fr)_26rem] 2xl:grid-cols-[minmax(0,1fr)_32rem] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <Panel title="Название">
            <div className="grid sm:grid-cols-2 gap-5">
              <Field label="Название конференции" className="sm:col-span-2" hint="Крупно на первом экране. По нему же сайт рисует узор-розетку: у каждого названия он свой.">
                <textarea className="field resize-none" rows={2} maxLength={300} value={form.name} onChange={(e) => set("name", e.target.value)} />
              </Field>
              <Field label="Вид мероприятия" className="sm:col-span-2" hint="Строка над названием.">
                {text("kind", 200, "Международная научно-практическая конференция")}
              </Field>
              <Field label="Короткое название" hint="Рядом с логотипом и во вкладке браузера.">
                {text("shortName", 40)}
              </Field>
              <Field label="Посвящение" hint="Печатается на обложке программы. Можно оставить пустым.">
                {text("dedication", 100)}
              </Field>
              <Field label="Описание" className="sm:col-span-2" hint="Одно-два предложения под названием.">
                <textarea className="field resize-y" rows={3} maxLength={1000} value={form.description} onChange={(e) => set("description", e.target.value)} />
              </Field>
            </div>
          </Panel>

          <Panel
            title="Когда и где"
            text={
              <>
                Дни докладов и последний день приёма заявок задаются отдельно, в разделе{" "}
                <Link to={tabHref("rules")} className="font-semibold underline underline-offset-4">
                  «Дни и время»
                </Link>
                .
              </>
            }
          >
            <div className="grid sm:grid-cols-3 gap-5">
              <Field label="Первый день">
                <input
                  type="date"
                  className="field"
                  value={form.startsOn}
                  onChange={(e) => {
                    const startsOn = e.target.value;
                    setForm((f) => ({
                      ...f,
                      startsOn,
                      // The conference keeps its length when it moves
                      endsOn: startsOn && f.startsOn && f.endsOn ? shift(f.endsOn, daysBetween(f.startsOn, startsOn)) : f.endsOn,
                    }));
                  }}
                />
              </Field>
              <Field label="Последний день">
                <input type="date" className="field" min={form.startsOn} value={form.endsOn} onChange={(e) => set("endsOn", e.target.value)} />
              </Field>
              <Field label="Открытие в">
                <input type="time" className="field" value={form.startTime} onChange={(e) => set("startTime", e.target.value)} />
              </Field>
              <Field label="Город">{text("city", 100)}</Field>
              <Field label="Место" className="sm:col-span-2">
                {text("venue", 200, "Название вуза, адрес")}
              </Field>
            </div>
          </Panel>

          <Panel title="Цвета" text="Меняются на всём сайте сразу.">
            <div role="radiogroup" aria-label="Цвета сайта" className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {THEMES.map((t) => {
                const isOn = form.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={isOn}
                    onClick={() => set("theme", t.id)}
                    className={`rounded-2xl p-1.5 text-left cursor-pointer transition-shadow ${
                      isOn ? "ring-3 ring-brand" : "ring-1 ring-brand/20 hover:ring-brand/60"
                    }`}
                  >
                    <span aria-hidden className="h-20 rounded-xl overflow-hidden flex items-end" style={{ backgroundColor: t.deep }}>
                      <span className="h-8 flex-[3]" style={{ backgroundColor: t.brand }} />
                      <span className="h-8 flex-1" style={{ backgroundColor: t.gold }} />
                      <span className="h-8 flex-1" style={{ backgroundColor: t.paper }} />
                    </span>
                    <span className="px-1.5 py-2 flex items-center justify-between font-semibold">
                      {t.label}
                      {isOn && <Check aria-hidden className="size-5" strokeWidth={2.5} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </Panel>

          <Panel title="Порядок блоков" text="Как стоят блоки на главной странице под первым экраном. Ненужный можно скрыть.">
            <ol className="divide-y divide-brand/12 -my-2">
              {form.blocks.map((b, i) => {
                const info = BLOCKS.find((x) => x.id === b.id)!;
                return (
                  <li key={b.id} className="bg-white py-2 flex items-center gap-3" style={{ viewTransitionName: `block-${b.id}` }}>
                    <MoveButtons
                      name={info.label}
                      index={i}
                      count={form.blocks.length}
                      onMove={(to) => animateMove(() => set("blocks", moved(form.blocks, i, to)))}
                    />
                    <div className={`flex-1 min-w-0 ${b.visible ? "" : "text-brand/75"}`}>
                      <p className="font-bold">{info.label}</p>
                      <p className="text-sm text-brand/80">{b.visible ? info.hint : "Скрыт, посетители его не видят"}</p>
                    </div>
                    <button
                      type="button"
                      aria-pressed={b.visible}
                      aria-label={`Показывать блок «${info.label}»`}
                      onClick={() => set("blocks", form.blocks.map((x) => (x.id === b.id ? { ...x, visible: !x.visible } : x)))}
                      className={`h-11 px-4 rounded-full font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                        b.visible ? "bg-brand/10 hover:bg-brand/15" : "ring-1 ring-inset ring-brand/30 hover:bg-brand/5"
                      }`}
                    >
                      {b.visible ? <Eye aria-hidden className="size-5" /> : <EyeOff aria-hidden className="size-5" />}
                      <span className="max-sm:hidden">{b.visible ? "Показан" : "Скрыт"}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </Panel>

          <Panel title="Этапы" text="Сайт сам отмечает, какой этап прошёл и какой идёт сейчас.">
            {areStagesOld && (
              <div className="mb-5 rounded-xl bg-gold/20 p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="font-semibold">
                  Конференция сдвинулась на {plural(Math.abs(shifted), "день", "дня", "дней")}, а этапы остались на старых датах.
                </p>
                <button
                  type="button"
                  className="btn-line min-h-11!"
                  onClick={() => set("stages", form.stages.map((s) => ({ ...s, from: s.from && shift(s.from, shifted), to: s.to && shift(s.to, shifted) })))}
                >
                  Сдвинуть этапы
                </button>
              </div>
            )}
            <ol className="divide-y divide-brand/12 -my-3">
              {form.stages.map((s, i) => (
                <Item
                  key={keys.stages[i]}
                  title={s.title}
                  note={s.from && s.to && s.from <= s.to ? formatPeriod(s.from, s.to) : ""}
                  index={i}
                  count={form.stages.length}
                  onMove={(to) => animateMove(() => moveItem("stages", i, to))}
                  onRemove={() => removeItem("stages", i)}
                >
                    <Field label="Название этапа" className="sm:col-span-2">
                      <input className="field" maxLength={200} value={s.title} onChange={(e) => setItem("stages", i, { title: e.target.value })} />
                    </Field>
                    <Field label="Начало">
                      <input
                        type="date"
                        className="field"
                        value={s.from}
                        onChange={(e) => setItem("stages", i, { from: e.target.value, ...(s.to < e.target.value && { to: e.target.value }) })}
                      />
                    </Field>
                    <Field label="Конец">
                      <input type="date" className="field" min={s.from} value={s.to} onChange={(e) => setItem("stages", i, { to: e.target.value })} />
                    </Field>
                    <Field label="Пояснение" className="sm:col-span-2">
                      <textarea className="field resize-y" rows={2} maxLength={600} value={s.text} onChange={(e) => setItem("stages", i, { text: e.target.value })} />
                    </Field>
                  </Item>
              ))}
            </ol>
            <button
              type="button"
              disabled={form.stages.length >= 12}
              className="btn-line mt-6"
              onClick={() => addItem("stages", { title: "", text: "", from: form.startsOn, to: form.startsOn })}
            >
              <Plus aria-hidden className="size-5" />
              Добавить этап
            </button>
          </Panel>

          <Panel title="Организаторы">
            <ol className="divide-y divide-brand/12 -my-3">
              {form.organizers.map((o, i) => (
                <Item
                  key={keys.organizers[i]}
                  title={o.name}
                  note={o.role}
                  index={i}
                  count={form.organizers.length}
                  onMove={(to) => animateMove(() => moveItem("organizers", i, to))}
                  onRemove={() => removeItem("organizers", i)}
                >
                    <Field label="Название организации">
                      <input className="field" maxLength={300} value={o.name} onChange={(e) => setItem("organizers", i, { name: e.target.value })} />
                    </Field>
                    <Field label="Роль">
                      <input className="field" maxLength={100} value={o.role} placeholder="Соорганизатор" onChange={(e) => setItem("organizers", i, { role: e.target.value })} />
                    </Field>
                    <Field label="Коротко о ней">
                      <textarea className="field resize-y" rows={2} maxLength={600} value={o.text} onChange={(e) => setItem("organizers", i, { text: e.target.value })} />
                    </Field>
                  </Item>
              ))}
            </ol>
            <button
              type="button"
              disabled={form.organizers.length >= 12}
              className="btn-line mt-6"
              onClick={() => addItem("organizers", { role: "", name: "", text: "" })}
            >
              <Plus aria-hidden className="size-5" />
              Добавить организатора
            </button>
          </Panel>

          <SaveBar isDirty={isDirty} isSaving={save.isPending} error={error} onSave={submit} onReset={reset} />
        </div>

        <div className="max-[88rem]:hidden sticky top-24">
          <p className="mb-2 font-semibold">Так выглядит главная страница</p>
          <div
            tabIndex={0}
            role="region"
            aria-label="Предпросмотр главной страницы"
            className="h-[calc(100vh-9rem)] overflow-y-auto rounded-2xl ring-1 ring-brand/15"
          >
            {preview}
          </div>
        </div>
      </div>

      {isPreviewOpen && (
        <Dialog title="Главная страница" isWide onClose={() => setIsPreviewOpen(false)}>
          <div className="rounded-xl overflow-hidden ring-1 ring-brand/15">{preview}</div>
        </Dialog>
      )}
      {guard}
    </>
  );
}

/** One line until opened, so a long list stays easy to scan and to reorder */
function Item({
  title,
  note,
  index,
  count,
  onMove,
  onRemove,
  children,
}: {
  title: string;
  note?: string;
  index: number;
  count: number;
  onMove: (to: number) => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  // A new item has nothing to show yet, so it starts open
  const [isOpen, setIsOpen] = useState(!title);
  const name = title || "без названия";
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3 max-sm:flex-wrap">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
          className="min-w-0 flex-1 max-sm:basis-full min-h-11 text-left flex items-start gap-3 cursor-pointer group"
        >
          <ChevronDown aria-hidden className={`mt-1 size-5 shrink-0 transition-transform duration-200 ${isOpen ? "" : "-rotate-90"}`} />
          <span>
            <span className="block font-semibold text-lg leading-snug group-hover:underline underline-offset-4">{title || "Без названия"}</span>
            {note && <span className="text-sm text-brand/80">{note}</span>}
          </span>
        </button>
        <span className="flex shrink-0 max-sm:ml-5">
          <MoveButtons name={name} index={index} count={count} onMove={onMove} />
          <IconButton label={`Удалить: ${name}`} isDanger onClick={onRemove}>
            <Trash2 aria-hidden className="size-5" />
          </IconButton>
        </span>
      </div>
      {isOpen && <div className="mt-3 mb-3 sm:pl-8 grid sm:grid-cols-2 gap-4 animate-in fade-in duration-200">{children}</div>}
    </li>
  );
}

/** The real page, only smaller and not clickable */
function Preview({ page, sections, talks }: { page: ConferencePage; sections: Section[]; talks: Talk[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current!);
    box.current!.inert = true;
    return () => observer.disconnect();
  }, []);
  // The page lays itself out for the window, so it has to be as wide as the window here
  const full = Math.min(window.innerWidth, 1280);
  return (
    <div ref={box} className="overflow-hidden">
      {width > 0 && (
        <div data-theme={page.theme} className="bg-paper text-brand select-none" style={{ width: full, zoom: width / full }}>
          <ConferenceView page={page} sections={sections} talks={talks} />
        </div>
      )}
    </div>
  );
}
