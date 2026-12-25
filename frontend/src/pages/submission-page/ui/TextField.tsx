import type { LucideIcon } from "lucide-react";
import type { InputHTMLAttributes } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon: LucideIcon;
  registration: UseFormRegisterReturn;
  hint?: string;
  error?: string;
}

export function TextField({ label, icon: Icon, registration, hint, error, ...input }: TextFieldProps) {
  const id = `f-${registration.name}`;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-bold text-[#1a4d3e] mb-1.5">
        {label}
      </label>
      <div className="relative">
        <Icon
          aria-hidden
          className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#1a4d3e]/50 pointer-events-none"
        />
        <input
          id={id}
          aria-invalid={!!error}
          aria-describedby={hint || error ? `${id}-note` : undefined}
          {...registration}
          {...input}
          className={`w-full pl-10 pr-4 py-3 rounded-xl bg-white border text-base sm:text-sm font-medium text-[#1a4d3e] placeholder:text-[#1a4d3e]/45 focus:outline-none focus:border-[#1a4d3e] focus:ring-3 focus:ring-[#1a4d3e]/15 ${
            error ? "border-red-600" : "border-[#1a4d3e]/30"
          }`}
        />
      </div>
      {(error || hint) && (
        <p id={`${id}-note`} className={`text-xs mt-1.5 ${error ? "text-red-700 font-semibold" : "text-[#1a4d3e]/75"}`}>
          {error || hint}
        </p>
      )}
    </div>
  );
}
