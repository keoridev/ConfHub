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
        <div className="size-8 border-3 border-brand/20 border-t-brand rounded-full animate-spin" />
      </div>
    );
  }

  if (isError || !summary) {
    return (
      <Notice title="Не удалось загрузить призовые фонды">
        <button
          type="button"
          onClick={() => refetch()}
          className="btn-brand"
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
          <>
            <p className="max-w-xl">Когда оргкомитет откроет призовой фонд, здесь можно будет поддержать любую секцию.</p>
            <Link to={pathKeys.program} viewTransition className="btn-brand mt-7">
              Открыть программу
            </Link>
          </>
        )}
      </Notice>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_28rem] lg:gap-x-14">
        <header className="lg:col-start-1 space-y-3 mb-6 lg:mb-8">
          <h1 className="font-display font-semibold text-4xl sm:text-6xl text-brand tracking-[-0.035em] leading-[1.05] text-balance">
            Призовой фонд секций
          </h1>
          <p className="text-lg text-brand/85 leading-relaxed max-w-2xl">
            Каждая секция конференции собирает свой фонд на призы участникам. Выберите секцию,
            укажите сумму и переведите её любым удобным способом.
          </p>
          <p className="text-brand/80">Деньги принимает {settings.recipientName}.</p>
          {summary.totalRaised > 0 && (
            <p className="text-base text-brand">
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

        <div className="lg:col-start-1 space-y-5">
          <FundList
            sections={sections}
            selectedId={openToken ? 0 : sectionId}
            onSelect={(id) => {
              setSectionId(id);
              setOpenToken(null);
              showSlip();
            }}
          />
          <section className="bg-white rounded-2xl p-5 sm:p-8 space-y-3">
            <h2 className="font-display font-semibold text-2xl tracking-tight text-brand">Если деньги останутся</h2>
            <p className="text-brand leading-relaxed whitespace-pre-line max-w-xl">{settings.leftoverRule}</p>
          </section>
          {summary.recentDonations.length > 0 && (
            <section className="bg-white rounded-2xl p-5 sm:p-8 space-y-4">
              <h2 className="font-display font-semibold text-2xl tracking-tight text-brand">Кто уже поддержал</h2>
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-24 text-brand">
      <h1 className="font-display font-semibold text-4xl sm:text-6xl leading-[1.05] tracking-[-0.035em] max-w-3xl text-balance">{title}</h1>
      <div className="mt-6 text-lg text-brand/85">{children}</div>
    </div>
  );
}
