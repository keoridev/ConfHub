import {
  CalendarDays,
  Clock,
  DoorOpen,
  FileText,
  HandHeart,
  LayoutDashboard,
  Layers,
  Palette,
  type LucideIcon,
} from "lucide-react";
import { pathKeys } from "~shared/lib";

export type Tab = "overview" | "talks" | "schedule" | "page" | "sections" | "rooms" | "rules" | "donations";

export interface TabInfo {
  id: Tab;
  label: string;
  icon: LucideIcon;
}

/** Grouped by how often they are needed: every day, once before the conference, money */
export const TAB_GROUPS: { title: string; tabs: TabInfo[] }[] = [
  {
    title: "Каждый день",
    tabs: [
      { id: "overview", label: "Обзор", icon: LayoutDashboard },
      { id: "talks", label: "Доклады", icon: FileText },
      { id: "schedule", label: "Расписание", icon: CalendarDays },
    ],
  },
  {
    title: "Настройка конференции",
    tabs: [
      { id: "page", label: "Тексты и вид", icon: Palette },
      { id: "rules", label: "Дни и время", icon: Clock },
      { id: "sections", label: "Секции", icon: Layers },
      { id: "rooms", label: "Аудитории", icon: DoorOpen },
    ],
  },
  {
    title: "Деньги",
    tabs: [{ id: "donations", label: "Призовой фонд", icon: HandHeart }],
  },
];
export const TABS = TAB_GROUPS.flatMap((g) => g.tabs);

/** Every tab has its own address, so it can be bookmarked and "Back" works */
export const tabHref = (tab: Tab, params: Record<string, string> = {}) =>
  `${pathKeys.admin}?${new URLSearchParams({ tab, ...params })}`;
