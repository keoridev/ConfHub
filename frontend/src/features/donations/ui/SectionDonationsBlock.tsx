import { useState } from "react";
import { Heart, Trophy, Users, Sparkles, ArrowUpRight, Building2 } from "lucide-react";
import { Card } from "@heroui/react";
import {
  useDonationSummaryQuery,
  formatSom,
  resolveDonationLogoUrl,
} from "../api/donationsApi";
import { DonateModal } from "./DonateModal";

export function SectionDonationsBlock() {
  const { data: summary, isLoading } = useDonationSummaryQuery();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedSectionId, setSelectedSectionId] = useState<number | undefined>(undefined);

  if (isLoading || !summary || !summary.settings.enabled || summary.sections.length === 0) {
    return null;
  }

  const openForSection = (sectionId?: number) => {
    setSelectedSectionId(sectionId);
    setModalOpen(true);
  };

  return (
    <section className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-3 border-b border-[#1a4d3e]/10">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#d4a84b]">
            <Heart className="size-3.5 fill-[#d4a84b]" />
            <span>Призовой фонд и поддержка секций</span>
          </div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-[#1a4d3e] tracking-tight">
            Поддержите научные секции конференции
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
            Выпускники, компании-партнёры и гости могут внести вклад в призовой фонд любой секции и разместить логотип своей организации на странице конференции.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-4 py-2.5 rounded-2xl bg-white border border-[#1a4d3e]/15 shadow-xs flex items-center gap-3">
            <div className="size-9 rounded-xl bg-[#d4a84b]/15 text-[#1a4d3e] flex items-center justify-center">
              <Trophy className="size-4 text-[#d4a84b]" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground block">
                Собрано всего
              </span>
              <span className="text-base sm:text-lg font-black text-[#1a4d3e]">
                {formatSom(summary.totalRaised)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openForSection(summary.sections[0]?.sectionId)}
            className="px-5 py-3 rounded-2xl bg-[#1a4d3e] hover:bg-[#143d31] text-white font-bold text-xs sm:text-sm shadow-sm transition-all flex items-center gap-2 cursor-pointer"
          >
            <Heart className="size-4 text-[#e6c16c] fill-[#e6c16c]" />
            <span>Поддержать секцию</span>
          </button>
        </div>
      </div>

      {/* Sections Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {summary.sections.map((sec) => {
          const pct =
            sec.goalAmount > 0
              ? Math.min(100, Math.round((sec.raisedAmount / sec.goalAmount) * 100))
              : sec.raisedAmount > 0
              ? 100
              : 0;

          const sectionSponsorsWithLogo = summary.recentDonations
            .filter((d) => d.sectionId === sec.sectionId && d.donorLogoUrl)
            .slice(0, 4);

          return (
            <Card
              key={sec.sectionId}
              className="p-4 sm:p-5 bg-white border border-[#1a4d3e]/15 hover:border-[#1a4d3e]/35 rounded-2xl shadow-xs transition-all flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#1a4d3e]/10 text-[#1a4d3e] text-[10px] font-black uppercase tracking-wider">
                    Секция №{sec.sectionId}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                    <Users className="size-3" />
                    <span>{sec.confirmedCount}</span>
                  </span>
                </div>

                <h3 className="text-sm font-extrabold text-[#1a4d3e] leading-snug line-clamp-2">
                  {sec.sectionTitle}
                </h3>

                {sec.supervisor && (
                  <p className="text-[11px] text-muted-foreground truncate">
                    Рук.: {sec.supervisor}
                  </p>
                )}

                {sectionSponsorsWithLogo.length > 0 && (
                  <div className="flex items-center gap-1.5 pt-1">
                    {sectionSponsorsWithLogo.map((sp) => (
                      <img
                        key={sp.id}
                        src={resolveDonationLogoUrl(sp.donorLogoUrl)}
                        alt={sp.donorOrg || sp.donorName}
                        title={sp.donorOrg ? `${sp.donorName} (${sp.donorOrg})` : sp.donorName}
                        className="size-7 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shadow-2xs"
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="space-y-1">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-black text-[#1a4d3e]">
                      {formatSom(sec.raisedAmount)}
                    </span>
                    {sec.goalAmount > 0 && (
                      <span className="text-[11px] text-muted-foreground font-semibold">
                        цель: {formatSom(sec.goalAmount)}
                      </span>
                    )}
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#f5f3ed] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#1a4d3e] to-[#d4a84b] transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openForSection(sec.sectionId)}
                  className="w-full py-2 px-3 rounded-xl bg-[#f5f3ed] hover:bg-[#1a4d3e] text-[#1a4d3e] hover:text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Heart className="size-3.5" />
                  <span>Положить в фонд секции</span>
                  <ArrowUpRight className="size-3.5" />
                </button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Recent Confirmed Supporters */}
      {summary.recentDonations.length > 0 && (
        <div className="p-4 sm:p-5 rounded-3xl bg-white border border-[#1a4d3e]/15 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#1a4d3e]">
            <Sparkles className="size-4 text-[#d4a84b]" />
            <span>Спонсоры и партнёры секций</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {summary.recentDonations.slice(0, 9).map((d) => {
              const logoSrc = resolveDonationLogoUrl(d.donorLogoUrl);
              return (
                <div
                  key={d.id}
                  className="p-3.5 rounded-2xl bg-[#fbfaf7] border border-[#1a4d3e]/10 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-start gap-3">
                    {logoSrc ? (
                      <img
                        src={logoSrc}
                        alt={d.donorOrg || d.donorName}
                        className="size-11 rounded-xl object-contain bg-white border border-slate-200 p-1 shrink-0"
                      />
                    ) : (
                      <div className="size-11 rounded-xl bg-[#1a4d3e]/10 text-[#1a4d3e] flex items-center justify-center shrink-0">
                        <Building2 className="size-5 text-[#1a4d3e]/60" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-extrabold text-[#1a4d3e] truncate">
                          {d.donorName}
                        </p>
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-black shrink-0">
                          +{formatSom(d.amount)}
                        </span>
                      </div>
                      {d.donorRole && (
                        <p className="text-[11px] font-semibold text-slate-700 truncate">
                          {d.donorRole}
                        </p>
                      )}
                      {d.donorOrg && (
                        <p className="text-[10px] text-muted-foreground truncate">{d.donorOrg}</p>
                      )}
                    </div>
                  </div>

                  <p className="text-[10px] font-semibold text-muted-foreground truncate">
                    Секция №{d.sectionId}: {d.sectionTitle}
                  </p>
                  {d.message && (
                    <p className="text-[11px] text-slate-700 italic line-clamp-2">
                      «{d.message}»
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <DonateModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        sections={summary.sections}
        initialSectionId={selectedSectionId}
        settings={summary.settings}
      />
    </section>
  );
}
