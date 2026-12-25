import type { ReactNode } from "react";

/** A payment slip: the filled part on top, the part to act on below the tear line */
export function Slip({ top, children }: { top: ReactNode; children: ReactNode }) {
  return (
    <div className="relative bg-white rounded-2xl text-brand">
      <div className="p-5 sm:p-7">{top}</div>
      <div aria-hidden className="relative h-0 border-t-2 border-dashed border-brand/25 mx-4">
        <span className="absolute -left-[26px] -top-[11px] size-5 rounded-full bg-paper [clip-path:inset(0_0_0_50%)]" />
        <span className="absolute -right-[26px] -top-[11px] size-5 rounded-full bg-paper [clip-path:inset(0_50%_0_0)]" />
      </div>
      <div className="p-5 sm:p-7">{children}</div>
    </div>
  );
}

export const fieldClass = "field";
export const labelClass = "block font-bold mb-1.5";
export const primaryButtonClass = "btn-gold w-full";
