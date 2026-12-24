import { useEffect, useRef, useState } from "react";
import {
  apiErrorMessage,
  availablePaymentMethods,
  formatSom,
  useCreateDonationMutation,
  type DonationSettings,
  type SectionDonationStats,
} from "~features/donations/api/donationsApi";
import { Slip, fieldClass, labelClass, primaryButtonClass } from "./Slip";

const PRESETS = [200, 500, 1000, 5000];
const MIN_AMOUNT = 50;
const MAX_AMOUNT = 10_000_000;
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];

type Field = "section" | "amount" | "name" | "contact" | "terms";

interface DonationSlipFormProps {
  sections: SectionDonationStats[];
  sectionId: number;
  onSectionChange: (id: number) => void;
  settings: DonationSettings;
  onCreated: (token: string) => void;
}

export function DonationSlipForm({
  sections,
  sectionId,
  onSectionChange,
  settings,
  onCreated,
}: DonationSlipFormProps) {
  const create = useCreateDonationMutation();
  const formRef = useRef<HTMLFormElement>(null);

  const [amount, setAmount] = useState("500");
  const [name, setName] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [contact, setContact] = useState("");
  const [org, setOrg] = useState("");
  const [role, setRole] = useState("");
  const [message, setMessage] = useState("");
  const [logo, setLogo] = useState<File | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  // Without requisites the only way to finish is for the organisers to write back
  const methods = availablePaymentMethods(settings);
  const contactRequired = methods.length === 0;

  useEffect(() => {
    if (!logo) {
      setLogoUrl(null);
      return;
    }
    const url = URL.createObjectURL(logo);
    setLogoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [logo]);

  const sum = Number(amount) || 0;
  const clear = (field: Field) => setErrors((prev) => ({ ...prev, [field]: undefined }));

  const pickLogo = (file?: File) => {
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type) || file.size > MAX_LOGO_BYTES) {
      setFormError("Логотип не подошёл: нужна картинка PNG, JPG или WEBP до 2 МБ.");
      return;
    }
    setFormError(null);
    setLogo(file);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (create.isPending) return;

    const found: Partial<Record<Field, string>> = {};
    if (!sections.some((s) => s.sectionId === sectionId)) found.section = "Выберите секцию";
    if (sum < MIN_AMOUNT) found.amount = `Минимальная сумма ${formatSom(MIN_AMOUNT)}`;
    else if (sum > MAX_AMOUNT) found.amount = `Максимальная сумма ${formatSom(MAX_AMOUNT)}`;
    if (!isAnonymous && !name.trim()) found.name = "Укажите имя или название либо отметьте «Не показывать имя»";
    if (contactRequired && !contact.trim()) found.contact = "Укажите телефон или почту, чтобы оргкомитет мог ответить";
    if (!terms) found.terms = "Подтвердите согласие";
    setErrors(found);
    setFormError(null);

    const first = Object.keys(found)[0];
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus();
      return;
    }

    try {
      const res = await create.mutateAsync({
        sectionId,
        amount: sum,
        paymentMethod: methods[0] ?? "cash",
        donorName: isAnonymous ? "Анонимный спонсор" : name.trim(),
        donorRole: isAnonymous ? undefined : role.trim(),
        donorOrg: isAnonymous ? undefined : org.trim(),
        donorContact: contact.trim(),
        message: message.trim(),
        isAnonymous,
        logoFile: logo,
      });
      if (res.trackToken) onCreated(res.trackToken);
    } catch (err) {
      setFormError(apiErrorMessage(err, "Не удалось сохранить взнос. Проверьте связь и попробуйте ещё раз."));
    }
  };

  return (
    <form ref={formRef} onSubmit={submit} noValidate>
      <Slip
        top={
          <div className="space-y-5">
            <div>
              <label htmlFor="d-section" className={labelClass}>
                Секция
              </label>
              <select
                id="d-section"
                data-field="section"
                value={sectionId || ""}
                aria-invalid={!!errors.section}
                onChange={(e) => {
                  onSectionChange(Number(e.target.value));
                  clear("section");
                }}
                className={`${fieldClass} text-ellipsis`}
              >
                <option value="" disabled>
                  Выберите секцию
                </option>
                {sections.map((s) => (
                  <option key={s.sectionId} value={s.sectionId}>
                    {s.sectionTitle}
                  </option>
                ))}
              </select>
              <FieldError text={errors.section} />
            </div>

            <div>
              <label htmlFor="d-amount" className={labelClass}>
                Сумма
              </label>
              <div className="flex items-baseline gap-2 border-b-2 border-[#1a4d3e]/30 focus-within:border-[#1a4d3e]">
                <input
                  id="d-amount"
                  data-field="amount"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={amount ? new Intl.NumberFormat("ru-RU").format(sum) : ""}
                  aria-invalid={!!errors.amount}
                  onChange={(e) => {
                    setAmount(e.target.value.replace(/\D/g, "").slice(0, 8));
                    clear("amount");
                  }}
                  className="min-w-0 flex-1 bg-transparent font-display text-4xl font-bold tabular-nums py-1 focus:outline-none"
                />
                <span className="text-xl font-bold">сом</span>
              </div>
              <FieldError text={errors.amount} />
              <div className="grid grid-cols-4 gap-2 mt-3">
                {PRESETS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={sum === v}
                    onClick={() => {
                      setAmount(String(v));
                      clear("amount");
                    }}
                    className={`py-2.5 rounded-lg text-sm font-bold tabular-nums cursor-pointer transition-colors ${
                      sum === v ? "bg-[#d4a84b] text-[#1a4d3e]" : "bg-[#1a4d3e]/7 hover:bg-[#1a4d3e]/14"
                    }`}
                  >
                    {new Intl.NumberFormat("ru-RU").format(v)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            {!isAnonymous && (
              <>
                <label htmlFor="d-name" className={labelClass}>
                  От кого
                </label>
                <input
                  id="d-name"
                  data-field="name"
                  value={name}
                  maxLength={200}
                  autoComplete="name"
                  aria-invalid={!!errors.name}
                  onChange={(e) => {
                    setName(e.target.value);
                    clear("name");
                  }}
                  placeholder="Имя или название компании"
                  className={fieldClass}
                />
                <FieldError text={errors.name} />
              </>
            )}
            <label className={`flex items-center gap-2.5 text-sm cursor-pointer py-1 ${isAnonymous ? "" : "mt-2"}`}>
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => {
                  setIsAnonymous(e.target.checked);
                  clear("name");
                }}
                className="size-4.5 accent-[#1a4d3e]"
              />
              Не показывать имя на сайте
            </label>
          </div>

          <div>
            <label htmlFor="d-contact" className={labelClass}>
              Телефон или почта{contactRequired ? "" : " (по желанию)"}
            </label>
            <input
              id="d-contact"
              data-field="contact"
              value={contact}
              maxLength={200}
              aria-invalid={!!errors.contact}
              aria-describedby="d-contact-hint"
              onChange={(e) => {
                setContact(e.target.value);
                clear("contact");
              }}
              className={fieldClass}
            />
            <p id="d-contact-hint" className="text-xs text-[#1a4d3e]/75 mt-1.5">
              {contactRequired
                ? "Реквизиты для перевода ещё не опубликованы. Оргкомитет напишет вам, как передать взнос."
                : "Видит только оргкомитет, на случай вопросов по переводу."}
            </p>
            <FieldError text={errors.contact} />
          </div>

          <details className="group border-y border-[#1a4d3e]/15 py-3">
            <summary className="text-sm font-bold cursor-pointer">
              {isAnonymous ? "Добавить пожелание" : "Добавить компанию, логотип и пожелание"}
            </summary>
            <div className="space-y-4 pt-4">
              {!isAnonymous && (
                <>
                  <div>
                    <label htmlFor="d-org" className={labelClass}>
                      Организация
                    </label>
                    <input id="d-org" value={org} maxLength={200} onChange={(e) => setOrg(e.target.value)} className={fieldClass} />
                  </div>
                  <div>
                    <label htmlFor="d-role" className={labelClass}>
                      Кто вы
                    </label>
                    <input
                      id="d-role"
                      value={role}
                      maxLength={160}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder="Например, выпускник МУИТ"
                      className={fieldClass}
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    {logoUrl && (
                      <img src={logoUrl} alt="Ваш логотип" className="size-14 rounded-lg object-contain border border-[#1a4d3e]/20 p-1" />
                    )}
                    <label className="text-sm font-bold underline underline-offset-4 cursor-pointer focus-within:outline-2 rounded">
                      {logo ? "Заменить логотип" : "Загрузить логотип"}
                      <input
                        type="file"
                        accept={LOGO_TYPES.join(",")}
                        className="sr-only"
                        onChange={(e) => {
                          pickLogo(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {logo ? (
                      <button type="button" onClick={() => setLogo(null)} className="text-sm cursor-pointer hover:underline">
                        Убрать
                      </button>
                    ) : (
                      <span className="text-xs text-[#1a4d3e]/75">PNG, JPG или WEBP до 2 МБ</span>
                    )}
                  </div>
                </>
              )}
              <div>
                <label htmlFor="d-message" className={labelClass}>
                  Пожелание участникам
                </label>
                <textarea
                  id="d-message"
                  rows={2}
                  value={message}
                  maxLength={500}
                  onChange={(e) => setMessage(e.target.value)}
                  className={fieldClass}
                />
              </div>
            </div>
          </details>

          <div>
            <label className="flex items-start gap-2.5 text-xs leading-relaxed cursor-pointer">
              <input
                type="checkbox"
                data-field="terms"
                checked={terms}
                aria-invalid={!!errors.terms}
                onChange={(e) => {
                  setTerms(e.target.checked);
                  clear("terms");
                }}
                className="size-4.5 mt-0.5 accent-[#1a4d3e] shrink-0"
              />
              <span>
                Это добровольное безвозмездное пожертвование. Оно не является оплатой услуг и не
                влияет на оценки жюри. Согласен на обработку указанных данных и их публикацию на
                сайте, кроме контактов.
              </span>
            </label>
            <FieldError text={errors.terms} />
          </div>

          {formError && <FieldError text={formError} />}

          <button type="submit" disabled={create.isPending} className={primaryButtonClass}>
            {create.isPending
              ? "Сохраняем…"
              : contactRequired
              ? "Отправить оргкомитету"
              : "Перейти к переводу"}
          </button>
        </div>
      </Slip>
    </form>
  );
}

function FieldError({ text }: { text?: string | null }) {
  if (!text) return null;
  return (
    <p role="alert" className="text-sm font-semibold text-red-700 mt-1.5">
      {text}
    </p>
  );
}
