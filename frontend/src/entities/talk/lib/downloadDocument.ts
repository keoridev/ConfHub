import { toast } from "sonner";
import { apiClient } from "~shared/lib/api/client";
import type { Talk } from "../model/types";

/** Saves the attached work; the address needs a login, so a plain link would not do */
export async function downloadDocument(talk: Talk, path = `/jury/talks/${talk.id}/document`) {
  try {
    const { data } = await apiClient.get<Blob>(path, { responseType: "blob" });
    const url = URL.createObjectURL(new Blob([data]));
    const link = document.createElement("a");
    link.href = url;
    link.download = talk.document?.originalName || `talk_${talk.id}.docx`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    toast.error("Файл не скачался. Обновите страницу и попробуйте ещё раз.");
  }
}
