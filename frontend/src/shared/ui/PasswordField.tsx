import { useId, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

/** Password with a button that shows what has been typed */
export function PasswordField({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [isShown, setIsShown] = useState(false);
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block font-bold mb-1.5">
        {label}
      </label>
      <div className="relative">
        <input id={id} required type={isShown ? "text" : "password"} {...input} className="field pr-13!" />
        <button
          type="button"
          onClick={() => setIsShown(!isShown)}
          aria-label={isShown ? "Скрыть пароль" : "Показать пароль"}
          className="absolute right-0.5 top-0.5 size-11 rounded-xl flex items-center justify-center cursor-pointer hover:bg-brand/8"
        >
          {isShown ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
        </button>
      </div>
      {hint && <p className="text-sm mt-1.5 text-brand/80">{hint}</p>}
    </div>
  );
}
