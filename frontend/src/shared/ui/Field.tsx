import type { ReactNode } from "react";

/** Label above, hint below; the control inside gets its name from the label */
export function Field({
  label,
  hint,
  className = "",
  children,
}: {
  label: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="block font-bold mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-sm mt-1.5 text-brand/80">{hint}</span>}
    </label>
  );
}
