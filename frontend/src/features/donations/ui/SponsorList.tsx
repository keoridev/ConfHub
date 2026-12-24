import { formatSom, resolveDonationLogoUrl, type PublicDonation } from "../api/donationsApi";

export function SponsorList({ donations }: { donations: PublicDonation[] }) {
  if (donations.length === 0) return null;

  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-x-8">
      {donations.map((d) => {
        const logo = resolveDonationLogoUrl(d.donorLogoUrl);
        const about = [d.donorRole, d.donorOrg].filter(Boolean).join(", ");
        return (
          <li key={d.id} className="flex gap-3 py-4 border-t border-[#1a4d3e]/15">
            {logo ? (
              <img
                src={logo}
                alt=""
                className="size-11 rounded-lg object-contain bg-white border border-[#1a4d3e]/15 p-1 shrink-0"
              />
            ) : (
              <span
                aria-hidden
                className="size-11 rounded-lg bg-[#1a4d3e]/10 text-[#1a4d3e] font-black flex items-center justify-center shrink-0"
              >
                {d.donorName.trim()[0]?.toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-1 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-bold text-[#1a4d3e] break-words min-w-0">{d.donorName}</p>
                <p className="font-bold text-[#1a4d3e] whitespace-nowrap tabular-nums">
                  {formatSom(d.amount)}
                </p>
              </div>
              {about && <p className="text-xs text-[#1a4d3e]/75">{about}</p>}
              <p className="text-xs text-[#1a4d3e]/75 line-clamp-1" title={d.sectionTitle}>
                {d.sectionTitle}
              </p>
              {d.message && <p className="text-xs text-[#1a4d3e] mt-1 line-clamp-3">«{d.message}»</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
