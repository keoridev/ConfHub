import { useState, useEffect, useRef } from "react";
import {
  X,
  Heart,
  QrCode,
  Smartphone,
  CreditCard,
  Copy,
  Check,
  CheckCircle2,
  ExternalLink,
  AlertCircle,
  Upload,
  Building2,
  Trash2,
} from "lucide-react";
import {
  useCreateDonationMutation,
  formatSom,
  type DonationSettings,
  type PaymentMethod,
  type SectionDonationStats,
  type AdminDonation,
} from "../api/donationsApi";

interface DonateModalProps {
  isOpen: boolean;
  onClose: () => void;
  sections: SectionDonationStats[];
  initialSectionId?: number;
  settings: DonationSettings;
}

const PRESET_AMOUNTS = [200, 500, 1000, 2000, 5000];
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export function DonateModal({
  isOpen,
  onClose,
  sections,
  initialSectionId,
  settings,
}: DonateModalProps) {
  const createDonation = useCreateDonationMutation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [sectionId, setSectionId] = useState<number>(
    initialSectionId || sections[0]?.sectionId || 0
  );
  const [amount, setAmount] = useState<string>("500");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("elqr");
  const [donorName, setDonorName] = useState("");
  const [donorRole, setDonorRole] = useState("");
  const [donorOrg, setDonorOrg] = useState("");
  const [donorContact, setDonorContact] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [message, setMessage] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [created, setCreated] = useState<AdminDonation | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (initialSectionId) {
        setSectionId(initialSectionId);
      } else if (sections.length > 0 && !sectionId) {
        setSectionId(sections[0].sectionId);
      }
      setErrorMsg(null);
      setCreated(null);
    }
  }, [isOpen, initialSectionId, sections]);

  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  if (!isOpen) return null;

  const selectedSection = sections.find((s) => s.sectionId === sectionId);
  const parsedAmount = parseInt(amount.replace(/\s+/g, ""), 10) || 0;

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setErrorMsg("Для логотипа поддерживаются только файлы PNG, JPG или WEBP.");
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setErrorMsg("Размер логотипа не должен превышать 2 МБ.");
      return;
    }
    setErrorMsg(null);
    if (logoPreview) URL.revokeObjectURL(logoPreview);
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const handleClearLogo = () => {
    if (logoPreview) URL.revokeObjectURL(logoPreview);
    setLogoFile(null);
    setLogoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!sectionId) {
      setErrorMsg("Выберите секцию для поддержки.");
      return;
    }
    if (parsedAmount < 50) {
      setErrorMsg("Минимальная сумма поддержки — 50 сом.");
      return;
    }
    if (!isAnonymous && !donorName.trim()) {
      setErrorMsg("Укажите ваше имя или отметьте «Анонимно».");
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg("Подтвердите согласие с условиями добровольного пожертвования.");
      return;
    }

    try {
      const res = await createDonation.mutateAsync({
        sectionId,
        amount: parsedAmount,
        paymentMethod,
        donorName: isAnonymous ? "Анонимный спонсор" : donorName.trim(),
        donorRole: isAnonymous ? undefined : donorRole.trim() || undefined,
        donorOrg: isAnonymous ? undefined : donorOrg.trim() || undefined,
        donorContact: donorContact.trim() || undefined,
        paymentReference: paymentReference.trim() || undefined,
        message: message.trim() || undefined,
        isAnonymous,
        logoFile: isAnonymous ? null : logoFile,
      });
      setCreated(res);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || "Не удалось отправить заявку. Попробуйте ещё раз.";
      setErrorMsg(msg);
    }
  };

  const handleCloseAndReset = () => {
    setCreated(null);
    setErrorMsg(null);
    setPaymentReference("");
    setMessage("");
    handleClearLogo();
    onClose();
  };

  const hasAnyRequisites = Boolean(
    settings.mbankPhone ||
      settings.odengiPhone ||
      settings.qrImageUrl ||
      settings.elqrPayload ||
      settings.bankDetails
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-[#1a4d3e]/15 max-h-[94vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#1a4d3e] to-[#13392e] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-white/10 text-[#e6c16c]">
              <Heart className="size-5 fill-[#e6c16c]" />
            </span>
            <div>
              <h3 className="text-base sm:text-lg font-black leading-tight">
                Поддержать секцию конференции
              </h3>
              <p className="text-[11px] text-white/75">
                Средства направляются в призовой фонд выбранной секции
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseAndReset}
            className="size-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
            aria-label="Закрыть"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {created ? (
            <div className="text-center space-y-4 py-3">
              <div className="size-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="size-8" />
              </div>
              <div className="space-y-1">
                <h4 className="text-lg font-black text-[#1a4d3e]">Спасибо за поддержку!</h4>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Заявка на сумму{" "}
                  <strong className="text-[#1a4d3e]">{formatSom(created.amount)}</strong> для секции{" "}
                  <strong className="text-[#1a4d3e]">«{selectedSection?.sectionTitle}»</strong>{" "}
                  зарегистрирована.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#f5f3ed] border border-[#1a4d3e]/15 text-left space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Код для комментария к переводу:
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("code", `DON-${created.id}`)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1a4d3e] hover:underline cursor-pointer"
                  >
                    {copiedKey === "code" ? (
                      <Check className="size-3.5" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                    <span>{copiedKey === "code" ? "Скопировано" : `DON-${created.id}`}</span>
                  </button>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Если вы ещё не перевели средства, укажите код <strong>DON-{created.id}</strong> в
                  комментарии к платежу. После проверки оргкомитетом ваш вклад и логотип отобразятся
                  на странице конференции.
                </p>
              </div>

              <button
                type="button"
                onClick={handleCloseAndReset}
                className="w-full py-3 rounded-xl bg-[#1a4d3e] hover:bg-[#143d31] text-white font-bold text-sm cursor-pointer transition-colors"
              >
                Готово
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* 1. Section selector */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#1a4d3e] mb-1.5">
                  Секция конференции
                </label>
                <select
                  value={sectionId}
                  onChange={(e) => setSectionId(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f5f3ed]/70 border border-[#1a4d3e]/20 text-sm font-semibold text-[#1a4d3e] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]"
                >
                  {sections.map((s) => (
                    <option key={s.sectionId} value={s.sectionId}>
                      №{s.sectionId}: {s.sectionTitle}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Amount selection */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#1a4d3e]">
                  Сумма поддержки (сом)
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {PRESET_AMOUNTS.map((val) => {
                    const active = parsedAmount === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setAmount(String(val))}
                        className={`py-2 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                          active
                            ? "bg-[#1a4d3e] text-white border-[#1a4d3e] shadow-xs"
                            : "bg-white text-[#1a4d3e] border-[#1a4d3e]/20 hover:bg-[#f5f3ed]"
                        }`}
                      >
                        {val.toLocaleString("ru-RU")}
                      </button>
                    );
                  })}
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min={50}
                    max={10000000}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Другая сумма"
                    className="w-full px-3.5 py-2.5 pr-14 rounded-xl bg-[#f5f3ed]/60 border border-[#1a4d3e]/20 text-sm font-bold text-[#1a4d3e] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                    СОМ
                  </span>
                </div>
              </div>

              {/* 3. Payment Method & Requisites */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#1a4d3e]">
                  Способ перевода
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: "elqr", label: "ЭлQR", icon: QrCode },
                      { id: "mbank", label: "MBank", icon: Smartphone },
                      { id: "odengi", label: "О!Деньги", icon: Smartphone },
                      { id: "card", label: "Банк / Карта", icon: CreditCard },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPaymentMethod(id)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        paymentMethod === id
                          ? "bg-[#1a4d3e] text-white border-[#1a4d3e]"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <Icon className="size-3.5 shrink-0" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                {/* Payment Requisites Box */}
                <div className="p-3.5 rounded-2xl bg-[#f5f3ed] border border-[#1a4d3e]/15 space-y-2 text-xs">
                  <div className="font-bold text-[#1a4d3e] flex items-center justify-between">
                    <span>Реквизиты получателя:</span>
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      {settings.recipientName || "Оргкомитет МУИТ"}
                    </span>
                  </div>

                  {!hasAnyRequisites ? (
                    <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-[11px] leading-relaxed">
                      Реквизиты оплаты (ЭлQR / MBank) ещё не заполнены администратором. Вы можете
                      оставить заявку — оргкомитет свяжется с вами, либо администратор добавит
                      реквизиты во вкладке «Донаты».
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {settings.qrImageUrl && paymentMethod === "elqr" && (
                        <div className="flex justify-center py-2">
                          <img
                            src={settings.qrImageUrl}
                            alt="ЭлQR для оплаты"
                            className="w-40 h-40 object-contain rounded-xl border border-[#1a4d3e]/15 bg-white p-1.5"
                          />
                        </div>
                      )}

                      {settings.elqrPayload && paymentMethod === "elqr" && (
                        <a
                          href={settings.elqrPayload}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-2 px-3 rounded-xl bg-[#d4a84b]/20 hover:bg-[#d4a84b]/30 text-[#1a4d3e] font-bold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="size-3.5" />
                          <span>Открыть ссылку оплаты ЭлQR</span>
                        </a>
                      )}

                      {settings.mbankPhone && (
                        <div className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-[#1a4d3e]/10">
                          <div>
                            <span className="text-[10px] text-muted-foreground block">MBank</span>
                            <span className="font-mono font-bold text-[#1a4d3e]">
                              {settings.mbankPhone}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText("mbank", settings.mbankPhone)}
                            className="px-2 py-1 rounded-lg bg-[#f5f3ed] hover:bg-[#e8e4d8] text-[#1a4d3e] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            {copiedKey === "mbank" ? (
                              <Check className="size-3" />
                            ) : (
                              <Copy className="size-3" />
                            )}
                            <span>{copiedKey === "mbank" ? "Ок" : "Копировать"}</span>
                          </button>
                        </div>
                      )}

                      {settings.odengiPhone && (
                        <div className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-[#1a4d3e]/10">
                          <div>
                            <span className="text-[10px] text-muted-foreground block">
                              О!Деньги
                            </span>
                            <span className="font-mono font-bold text-[#1a4d3e]">
                              {settings.odengiPhone}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText("odengi", settings.odengiPhone)}
                            className="px-2 py-1 rounded-lg bg-[#f5f3ed] hover:bg-[#e8e4d8] text-[#1a4d3e] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            {copiedKey === "odengi" ? (
                              <Check className="size-3" />
                            ) : (
                              <Copy className="size-3" />
                            )}
                            <span>{copiedKey === "odengi" ? "Ок" : "Копировать"}</span>
                          </button>
                        </div>
                      )}

                      {settings.bankDetails && (
                        <div className="bg-white px-3 py-2 rounded-xl border border-[#1a4d3e]/10 text-[11px] text-slate-700 whitespace-pre-line">
                          {settings.bankDetails}
                        </div>
                      )}
                    </div>
                  )}

                  {settings.instructions && (
                    <p className="text-[11px] text-muted-foreground leading-relaxed pt-1">
                      {settings.instructions}
                    </p>
                  )}
                </div>
              </div>

              {/* 4. Sponsor / Organization / Logo Details */}
              <div className="p-3.5 rounded-2xl border border-[#1a4d3e]/15 bg-[#fbfaf7] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#1a4d3e] flex items-center gap-1.5">
                    <Building2 className="size-3.5 text-[#d4a84b]" />
                    <span>Информация о спонсоре</span>
                  </span>
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAnonymous}
                      onChange={(e) => setIsAnonymous(e.target.checked)}
                      className="size-3.5 accent-[#1a4d3e] rounded cursor-pointer"
                    />
                    <span>Анонимно</span>
                  </label>
                </div>

                {!isAnonymous && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Имя / ФИО или название *
                        </label>
                        <input
                          type="text"
                          value={donorName}
                          onChange={(e) => setDonorName(e.target.value)}
                          placeholder="Асанов Тимур или ОсОО «...»"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Кто вы (статус / должность)
                        </label>
                        <input
                          type="text"
                          value={donorRole}
                          onChange={(e) => setDonorRole(e.target.value)}
                          placeholder="Выпускник МУИТ, Партнёр, CEO..."
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Организация / Компания
                      </label>
                      <input
                        type="text"
                        value={donorOrg}
                        onChange={(e) => setDonorOrg(e.target.value)}
                        placeholder="Например: ОсОО «ТехноСофт», ОАО «Банк», МУИТ"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]"
                      />
                    </div>

                    {/* Logo Upload */}
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Логотип организации или фото (по желанию)
                      </label>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLogoSelect}
                        className="hidden"
                      />

                      {logoPreview ? (
                        <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-[#1a4d3e]/20">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={logoPreview}
                              alt="Превью логотипа"
                              className="size-12 rounded-xl object-contain bg-[#f5f3ed] border border-slate-200 p-1 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#1a4d3e] truncate">
                                {logoFile?.name}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                Будет отображаться рядом с вашим вкладом
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleClearLogo}
                            className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer shrink-0"
                            title="Убрать логотип"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full py-2.5 px-3 rounded-xl border border-dashed border-[#1a4d3e]/35 bg-white hover:bg-[#f5f3ed]/70 text-xs font-semibold text-[#1a4d3e] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <Upload className="size-3.5 text-[#d4a84b]" />
                          <span>Загрузить логотип (PNG, JPG, WEBP до 2 МБ)</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Номер чека / транзакции (необяз.)
                    </label>
                    <input
                      type="text"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="Для быстрой сверки перевода"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Телефон / Email для связи (скрыто)
                    </label>
                    <input
                      type="text"
                      value={donorContact}
                      onChange={(e) => setDonorContact(e.target.value)}
                      placeholder="+996 ..."
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Пожелание участникам секции (необяз.)
                  </label>
                  <textarea
                    rows={2}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Удачи молодым исследователям!"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#1a4d3e] resize-none"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#f5f3ed]/80 border border-[#1a4d3e]/15 text-[11px] text-slate-700 leading-relaxed cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="size-4 mt-0.5 accent-[#1a4d3e] rounded shrink-0 cursor-pointer"
                />
                <span>
                  Подтверждаю, что взнос является <strong>добровольным безвозмездным пожертвованием</strong> в призовой фонд секции, не является оплатой услуг и <strong>не влияет на оценки жюри</strong>, а также даю согласие на обработку и публикацию указанных данных (имени/организации/логотипа) на сайте конференции.
                </span>
              </label>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={createDonation.isPending}
                className="w-full py-3 rounded-xl bg-[#d4a84b] hover:bg-[#c4983b] disabled:opacity-60 text-[#1a4d3e] font-black text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Heart className="size-4 fill-[#1a4d3e]" />
                <span>
                  {createDonation.isPending
                    ? "Отправка..."
                    : `Поддержать секцию на ${parsedAmount > 0 ? formatSom(parsedAmount) : "..."}`}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
