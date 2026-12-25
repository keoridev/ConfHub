/** Everything the site says about a conference; an admin edits it in «Конференция» */
export interface ConferencePage {
  kind: string;
  name: string;
  shortName: string;
  description: string;
  venue: string;
  city: string;
  dedication: string;
  /** "YYYY-MM-DD" */
  startsOn: string;
  /** Local (Asia/Bishkek) "HH:MM" */
  startTime: string;
  endsOn: string;
  theme: ThemeId;
  organizers: { role: string; name: string; text: string }[];
  stages: { title: string; text: string; from: string; to: string }[];
  /** Blocks of the main page in the order they are shown */
  blocks: { id: BlockId; visible: boolean }[];
}

export const THEMES = [
  { id: "malachite", label: "Малахит", brand: "#0b4a3b", deep: "#062e26", gold: "#e5ab3c", paper: "#eff4f2" },
  { id: "cobalt", label: "Кобальт", brand: "#22348f", deep: "#0f1a55", gold: "#ff9166", paper: "#f0f2fa" },
  { id: "garnet", label: "Гранат", brand: "#7b1b38", deep: "#430b1e", gold: "#efb562", paper: "#f7f1f3" },
  { id: "plum", label: "Слива", brand: "#4d2880", deep: "#271244", gold: "#63d4b3", paper: "#f4f1f9" },
  { id: "lagoon", label: "Лагуна", brand: "#094859", deep: "#06323e", gold: "#ff8a75", paper: "#edf4f6" },
] as const;
export type ThemeId = (typeof THEMES)[number]["id"];

export const BLOCKS = [
  { id: "stages", label: "Этапы", hint: "Что происходит и когда" },
  { id: "sections", label: "Секции", hint: "Направления и число докладов" },
  { id: "organizers", label: "Организаторы", hint: "Кто проводит конференцию" },
  { id: "support", label: "Призовой фонд", hint: "Виден, пока включён приём взносов" },
] as const;
export type BlockId = (typeof BLOCKS)[number]["id"];

// Shown until an admin saves the page; the same texts that used to be written into the site.
export const DEFAULT_PAGE: ConferencePage = {
  kind: "XVIII Международная научно-практическая конференция-конкурс",
  name: "Инновационные технологии и передовые решения",
  shortName: "МУИТ, 2026",
  description:
    "Конкурс научных докладов студентов и молодых учёных. Здесь расписание секций, тексты докладов и подача заявок.",
  venue: "МУИТ, очно и онлайн",
  city: "Бишкек",
  dedication: "Посвящается Дню науки",
  startsOn: "2026-11-10",
  startTime: "09:00",
  endsOn: "2026-11-18",
  theme: "malachite",
  organizers: [
    {
      role: "Главный соорганизатор",
      name: "Министерство науки, высшего образования и инноваций Кыргызской Республики",
      text: "Поддерживает научные инициативы студентов и внедрение новых технологий в экономику.",
    },
    {
      role: "Площадка конференции",
      name: "Международный университет инновационных технологий (МУИТ)",
      text: "Вуз Кыргызстана в области цифровизации, IT и прикладной инженерии. Здесь проходят очные секции.",
    },
  ],
  stages: [
    {
      title: "Приём заявок",
      text: "Участники регистрируются, загружают файл Word и получают предварительную проверку.",
      from: "2026-10-01",
      to: "2026-11-10",
    },
    {
      title: "Торжественное открытие",
      text: "Пленарное заседание ко Дню науки с участием Министерства. Начало в 09:00.",
      from: "2026-11-10",
      to: "2026-11-10",
    },
    {
      title: "Экспертиза жюри",
      text: "Жюри рецензирует доклады и распределяет их по аудиториям и времени.",
      from: "2026-11-10",
      to: "2026-11-12",
    },
    {
      title: "Заседания секций",
      text: "Очные и онлайн-доклады, вопросы и обсуждение.",
      from: "2026-11-11",
      to: "2026-11-17",
    },
    {
      title: "Награждение",
      text: "Итоги конкурса и вручение дипломов.",
      from: "2026-11-18",
      to: "2026-11-18",
    },
  ],
  blocks: BLOCKS.map((b) => ({ id: b.id, visible: true })),
};

const DAY = 24 * 60 * 60 * 1000;
export const dayStart = (day: string) => Date.parse(`${day}T00:00:00+06:00`);
export const dayEnd = (day: string) => dayStart(day) + DAY;

export type Phase = "before" | "now" | "after";
export const periodPhase = (from: string, to: string, now = Date.now()): Phase =>
  now < dayStart(from) ? "before" : now < dayEnd(to) ? "now" : "after";

export const openingTime = (page: Pick<ConferencePage, "startsOn" | "startTime">) =>
  Date.parse(`${page.startsOn}T${page.startTime}:00+06:00`);

const part = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("ru-RU", { ...options, timeZone: "UTC" }).formatToParts(new Date(`${day}T12:00:00Z`));
const pick = (parts: Intl.DateTimeFormatPart[], type: string) => parts.find((p) => p.type === type)?.value ?? "";

/** "10–18 ноября 2026", "30 ноября – 2 декабря 2026", "10 ноября 2026" */
export function formatPeriod(from: string, to: string, withYear = true): string {
  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" };
  const [a, b] = [part(from, options), part(to, options)];
  const [dayA, monthA, yearA] = [pick(a, "day"), pick(a, "month"), pick(a, "year")];
  const [dayB, monthB, yearB] = [pick(b, "day"), pick(b, "month"), pick(b, "year")];
  const tail = withYear ? `${monthB} ${yearB}` : monthB;
  if (from === to) return `${dayB} ${tail}`;
  if (yearA !== yearB) return `${dayA} ${monthA} ${yearA} – ${dayB} ${monthB} ${yearB}`;
  if (monthA !== monthB) return `${dayA} ${monthA} – ${dayB} ${tail}`;
  return `${dayA}–${dayB} ${tail}`;
}
