import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { pathKeys } from "~shared/lib";
import { useDonationSummaryQuery, formatSom } from "~features/donations/api/donationsApi";
import { SponsorList } from "~features/donations/ui/SponsorList";
import { FundList } from "./ui/FundList";
import { DonationSlipForm } from "./ui/DonationSlipForm";
import { DonationSlipPayment } from "./ui/DonationSlipPayment";
import { MyDonations } from "./ui/MyDonations";
import { readMyDonations, saveMyDonations } from "./model/myDonations";

export function SupportPage() {
  const { data: summary, isLoading, isError, refetch } = useDonationSummaryQuery();
  const [params, setParams] = useSearchParams();
  const [tokens, setTokens] = useState(readMyDonations);
  const [openToken, setOpenToken] = useState<string | null>(null);
  const slipRef = useRef<HTMLDivElement>(null);

  const sectionId = Number(params.get("section")) || 0;
  const setSectionId = (id: number) =>
    setParams(id ? { section: String(id) } : {}, { replace: true });

  const showSlip = () => {
    // On a phone the slip sits above the list, so bring it back into view
    if (window.innerWidth < 1024) {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      slipRef.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center" role="status" aria-label="Загрузка">
        <div className="size-8 border-3 border-[#1a4d3e]/20 border-t-[#1a4d3e] rounded-full animate-spin" />
      </div>
    );
  }

  if (isError || !summary) {
    return (
      <Notice title="Не удалось загрузить призовые фонды">
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-4 px-5 py-3 rounded-xl bg-[#1a4d3e] text-white font-bold text-sm cursor-pointer"
        >
          Загрузить ещё раз
        </button>
      </Notice>
    );
  }

  const { settings, sections } = summary;
  if (!settings.enabled || sections.length === 0) {
    return (
      <Notice title="Сейчас взносы не принимаются">
        {summary.totalRaised > 0 ? (
          <Link to={pathKeys.supportReport} className="font-bold underline underline-offset-4">
            Посмотреть, сколько собрано и потрачено
          </Link>
        ) : (
          "Загляните сюда позже."
        )}
      </Notice>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-x-14">
        <header className="lg:col-start-1 space-y-3 mb-6 lg:mb-8">
          <h1 className="text-3xl sm:text-5xl font-black text-[#1a4d3e] tracking-tight leading-[1.08] text-balance">
            Призовой фонд секций
          </h1>
          <p className="text-base text-[#1a4d3e]/80 leading-relaxed max-w-xl">
            Каждая секция конференции собирает свой фонд на призы участникам. Выберите секцию,
            укажите сумму и переведите её любым удобным способом.
          </p>
          <p className="text-sm text-[#1a4d3e]/80">Деньги принимает {settings.recipientName}.</p>
          {summary.totalRaised > 0 && (
            <p className="text-base text-[#1a4d3e]">
              Собрано <strong>{formatSom(summary.totalRaised)}</strong>.{" "}
              <Link to={pathKeys.supportReport} className="font-bold underline underline-offset-4">
                Отчёт о расходах
              </Link>
            </p>
          )}
        </header>

        <div ref={slipRef} className="lg:col-start-2 lg:row-start-1 lg:row-span-3 scroll-mt-20 mb-10 lg:mb-0">
          <div className="lg:sticky lg:top-24 space-y-5">
            {openToken ? (
              <DonationSlipPayment
                key={openToken}
                token={openToken}
                settings={settings}
                onNew={() => setOpenToken(null)}
              />
            ) : (
              <DonationSlipForm
                sections={sections}
                sectionId={sectionId}
                onSectionChange={setSectionId}
                settings={settings}
                onCreated={(token) => {
                  setTokens(saveMyDonations([token, ...tokens]));
                  setOpenToken(token);
                  showSlip();
                }}
              />
            )}
            <MyDonations
              tokens={tokens}
              openToken={openToken}
              onOpen={(token) => {
                setOpenToken(token);
                showSlip();
              }}
              onForget={(token) => setTokens(saveMyDonations(tokens.filter((t) => t !== token)))}
            />
          </div>
        </div>

        <div className="lg:col-start-1 space-y-12">
          <FundList
            sections={sections}
            selectedId={openToken ? 0 : sectionId}
            onSelect={(id) => {
              setSectionId(id);
              setOpenToken(null);
              showSlip();
            }}
          />
          <section className="space-y-2">
            <h2 className="text-xl font-bold text-[#1a4d3e]">Если деньги останутся</h2>
            <p className="text-sm text-[#1a4d3e] leading-relaxed whitespace-pre-line max-w-xl">{settings.leftoverRule}</p>
          </section>
          {summary.recentDonations.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xl font-bold text-[#1a4d3e]">Кто уже поддержал</h2>
              <SponsorList donations={summary.recentDonations} />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="max-w-md mx-auto px-4 py-24 text-center text-[#1a4d3e]">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="mt-2 text-sm">{children}</div>
    </div>
  );
}
