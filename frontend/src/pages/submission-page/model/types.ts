import { z } from "zod";

export interface CoAuthorItem {
  id: string;
  fullName: string;
  university: string;
  groupName: string;
}

export const DRAFT_STORAGE_KEY = "conf_hub_submission_draft_v2";

/** Keywords may be phrases ("машинное обучение"), so spaces do not separate them */
export const parseKeywords = (val: string): string[] =>
  (val || "").split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);

export const TITLE_MIN_LENGTH = 5;
export const TITLE_MAX_LENGTH = 500;
export const KEYWORDS_MIN = 5;
export const KEYWORDS_MAX = 10;
export const ABSTRACT_MIN = 250;
export const ABSTRACT_MAX = 500;

export const submissionSchema = z.object({
  title: z
    .string()
    .min(TITLE_MIN_LENGTH, `Минимум ${TITLE_MIN_LENGTH} символов`)
    .max(TITLE_MAX_LENGTH, `Максимум ${TITLE_MAX_LENGTH} символов`)
    // Pasted titles may contain line breaks; store them as one line
    .transform((v) => v.replace(/\s*\n\s*/g, " ").trim()),
  sectionId: z.string().min(1, "Выберите секцию"),
  format: z.enum(["offline", "online"]),
  meetingUrl: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || val.trim() === "" || /^https?:\/\/.+/.test(val.trim()),
      { message: "Ссылка должна начинаться с http:// или https://" }
    ),
  speakerName: z.string().optional().or(z.literal("")),
  university: z.string().optional().or(z.literal("")),
  gradeOrGroup: z.string().optional().or(z.literal("")),
  authorEmail: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: "Некорректный адрес электронной почты",
    }),
  keywords: z
    .string()
    .superRefine((val, ctx) => {
      const words = parseKeywords(val);
      if (words.length < KEYWORDS_MIN) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Укажите не менее 5 ключевых слов (сейчас: ${words.length})`,
        });
      } else if (words.length > KEYWORDS_MAX) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Максимум 10 ключевых слов (сейчас: ${words.length})`,
        });
      }
    }),
  supervisor: z.string().optional().or(z.literal("")),
  abstract: z
    .string()
    .min(ABSTRACT_MIN, `Минимум ${ABSTRACT_MIN} символов (требование оргкомитета)`)
    .max(ABSTRACT_MAX, `Максимум ${ABSTRACT_MAX} символов (требование оргкомитета)`),
});

export type SubmissionFormValues = z.infer<typeof submissionSchema>;
