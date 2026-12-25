import type { InputHTMLAttributes } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  registration: UseFormRegisterReturn;
  hint?: string;
  error?: string;
}

export function TextField({ label, registration, hint, error, ...input }: TextFieldProps) {
  const id = `f-${registration.name}`;
  return (
    <div>
      <label htmlFor={id} className="block font-bold mb-2">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={!!error}
        aria-describedby={hint || error ? `${id}-note` : undefined}
        {...registration}
        {...input}
        className="field"
      />
      {(error || hint) && (
        <p id={`${id}-note`} className={`text-sm mt-1.5 ${error ? "text-red-700 font-semibold" : "text-brand/80"}`}>
          {error || hint}
        </p>
      )}
    </div>
  );
}
