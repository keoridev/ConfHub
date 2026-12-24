import type { ReactNode } from "react";

/** A payment slip: the filled part on top, the part to act on below the tear line */
export function Slip({ top, children }: { top: ReactNode; children: ReactNode }) {
  return (
    <div className="relative bg-white rounded-2xl border border-[#1a4d3e]/20 text-[#1a4d3e]">
      <div className="p-5 sm:p-6">{top}</div>
      <div aria-hidden className="relative h-0 border-t-2 border-dashed border-[#1a4d3e]/25 mx-4">
        <span className="absolute -left-[27px] -top-[11px] size-5 rounded-full bg-[#f5f3ed] border border-[#1a4d3e]/20 [clip-path:inset(0_0_0_50%)]" />
        <span className="absolute -right-[27px] -top-[11px] size-5 rounded-full bg-[#f5f3ed] border border-[#1a4d3e]/20 [clip-path:inset(0_50%_0_0)]" />
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </div>
  );
}

export const fieldClass =
  "w-full px-3.5 py-3 rounded-xl bg-white border border-[#1a4d3e]/30 text-base sm:text-sm text-[#1a4d3e] placeholder:text-[#1a4d3e]/50 focus:outline-none focus:border-[#1a4d3e] focus:ring-3 focus:ring-[#1a4d3e]/15";
export const labelClass = "block text-sm font-bold text-[#1a4d3e] mb-1.5";
export const primaryButtonClass =
  "w-full px-4 py-3.5 rounded-xl bg-[#1a4d3e] hover:bg-[#143d31] disabled:opacity-60 text-white font-bold text-base cursor-pointer disabled:cursor-default transition-colors";
