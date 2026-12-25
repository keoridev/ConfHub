import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiClient } from "~shared/lib/api/client";
import type { Talk } from "~entities/talk/model/types";
import { plural } from "~shared/lib";
import { downloadTalkCalendar } from "./calendar";
import { currentSubscription, PushDeniedError, pushSupport, subscribeToPush } from "./push";

interface Reminder {
  talkId: number;
  leadMinutes: number;
}

const key = ["reminders"] as const;
export const DEFAULT_LEAD = 15;
export const LEADS = [5, 15, 30, 60, 24 * 60];

export const leadLabel = (minutes: number) =>
  minutes % (24 * 60) === 0
    ? plural(minutes / (24 * 60), "день", "дня", "дней")
    : minutes % 60 === 0
    ? plural(minutes / 60, "час", "часа", "часов")
    : plural(minutes, "минуту", "минуты", "минут");

/** Reminders set in this browser, by talk id */
export function useRemindersQuery() {
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const subscription = await currentSubscription();
      if (!subscription) return [];
      return (await apiClient.post<Reminder[]>("/reminders/lookup", { endpoint: subscription.endpoint })).data;
    },
    staleTime: 60_000,
  });
  return new Map((query.data ?? []).map((r) => [r.talkId, r.leadMinutes]));
}

const isOver = (talk: Talk) => Boolean(talk.startTime && Date.parse(talk.startTime) <= Date.now());

export function useReminder(talk: Talk) {
  const qc = useQueryClient();
  const lead = useRemindersQuery().get(talk.id) ?? null;

  /** What to do when the browser cannot show notifications: a calendar event reminds just as well */
  const offerCalendar = (why: string) =>
    toast.warning(why, {
      duration: 12_000,
      description: talk.startTime && talk.endTime ? "Можно добавить доклад в календарь: он напомнит сам." : undefined,
      action:
        talk.startTime && talk.endTime
          ? { label: "В календарь", onClick: () => downloadTalkCalendar(talk, DEFAULT_LEAD) }
          : undefined,
    });

  const save = useMutation({
    mutationFn: async (minutes: number) => {
      const subscription = await subscribeToPush();
      await apiClient.put(`/talks/${talk.id}/reminder`, { subscription: subscription.toJSON(), leadMinutes: minutes });
      return minutes;
    },
    onSuccess: (minutes) => {
      qc.setQueryData<Reminder[]>(key, (old = []) => [
        ...old.filter((r) => r.talkId !== talk.id),
        { talkId: talk.id, leadMinutes: minutes },
      ]);
      toast.success(
        talk.startTime
          ? `Напомним за ${leadLabel(minutes)} до начала`
          : `Напомним за ${leadLabel(minutes)} до начала, когда докладу назначат время`
      );
    },
    onError: (err: any) => {
      if (err instanceof PushDeniedError) {
        offerCalendar("Браузер не разрешил уведомления");
      } else {
        offerCalendar(err?.response?.data?.error?.message || "Не получилось включить уведомления");
      }
    },
  });

  const remove = useMutation({
    mutationFn: async () => {
      const subscription = await currentSubscription();
      if (subscription) {
        await apiClient.delete(`/talks/${talk.id}/reminder`, { data: { endpoint: subscription.endpoint } });
      }
    },
    onSuccess: () => {
      qc.setQueryData<Reminder[]>(key, (old = []) => old.filter((r) => r.talkId !== talk.id));
      toast.info("Напоминание убрано");
    },
    onError: () => toast.error("Не удалось убрать напоминание. Попробуйте ещё раз."),
  });

  const set = (minutes: number) => {
    const support = pushSupport();
    if (support === "ok") return save.mutate(minutes);
    offerCalendar(
      support === "ios"
        ? "На iPhone уведомления работают, если добавить сайт на экран «Домой» и открыть его оттуда"
        : support === "denied"
        ? "Уведомления запрещены. Разрешите их в настройках сайта рядом с адресной строкой"
        : "Этот браузер не умеет показывать уведомления с сайта"
    );
  };

  return {
    /** Minutes before the talk, or null when there is no reminder */
    lead,
    set,
    remove: () => remove.mutate(),
    toggle: () => (lead === null ? set(DEFAULT_LEAD) : remove.mutate()),
    isPending: save.isPending || remove.isPending,
    isAvailable: !isOver(talk),
  };
}
