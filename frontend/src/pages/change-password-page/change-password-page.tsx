import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { useChangePasswordMutation, useCurrentUserQuery, useLogout } from "~entities/talk/api/queries";
import type { User } from "~entities/talk/model/types";
import { pathKeys } from "~shared/lib";
import { apiError } from "~shared/lib/apiError";
import { PasswordField } from "~shared/ui";
import { AuthScreen } from "~widgets/conference-view";

function homePath(role: User["role"]) {
  if (role === "admin") return pathKeys.admin;
  if (role === "jury") return pathKeys.jury;
  return pathKeys.submission;
}

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const { data: user } = useCurrentUserQuery();
  const change = useChangePasswordMutation();
  const logout = useLogout();
  const [form, setForm] = useState({ old: "", next: "", repeat: "" });
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");

  if (!user) return <Navigate to={pathKeys.login} replace />;

  const needsConsent = user.role === "student" && !!user.consentRequired;
  const input = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [name]: e.target.value }),
  });

  const problem = () => {
    if (form.next.length < 8) return "В новом пароле должно быть не меньше 8 символов";
    if (form.next === user.login) return "Пароль не должен совпадать с логином";
    if (form.next === form.old) return "Новый пароль должен отличаться от старого";
    if (form.next !== form.repeat) return "Пароли не совпадают";
    if (needsConsent && !consent) return "Без согласия на обработку данных участвовать в конференции нельзя";
    return "";
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = problem();
    setError(found);
    if (found) return;
    try {
      const data = await change.mutateAsync({ oldPassword: form.old, newPassword: form.next, consent });
      toast.success("Пароль изменён");
      navigate(homePath(data.user.role), { replace: true });
    } catch (err) {
      setError(apiError(err, "Пароль не изменился. Попробуйте ещё раз."));
    }
  };

  return (
    <AuthScreen>
      <form onSubmit={submit} className="space-y-5">
        <h1 className="font-display font-semibold text-3xl sm:text-4xl tracking-[-0.03em]">Новый пароль</h1>
        <p className="text-brand/85 leading-relaxed">
          {user.mustChangePassword
            ? "Вы вошли с временным паролем. Придумайте свой, чтобы продолжить."
            : "Введите текущий пароль и придумайте новый."}{" "}
          Ваш логин: <strong className="text-brand">{user.login}</strong>.
        </p>
        <PasswordField
          label={user.mustChangePassword ? "Временный пароль" : "Текущий пароль"}
          autoComplete="current-password"
          {...input("old")}
        />
        <PasswordField label="Новый пароль" hint="Не меньше 8 символов." autoComplete="new-password" {...input("next")} />
        <PasswordField label="Новый пароль ещё раз" autoComplete="new-password" {...input("repeat")} />
        {needsConsent && (
          <label className="flex items-start gap-3 cursor-pointer leading-relaxed">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-5 shrink-0 accent-brand" />
            Даю согласие на обработку моих персональных данных для участия в конференции.
          </label>
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 text-red-900 font-semibold p-4">
            {error}
          </p>
        )}
        <button type="submit" disabled={change.isPending} className="btn-gold w-full">
          {change.isPending ? "Сохраняем…" : "Сохранить пароль"}
        </button>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate(pathKeys.login, { replace: true });
          }}
          className="min-h-11 font-semibold flex items-center gap-2 cursor-pointer hover:underline underline-offset-4"
        >
          <LogOut aria-hidden className="size-4" />
          Выйти и войти под другим именем
        </button>
      </form>
    </AuthScreen>
  );
}

export const changePasswordPageRoute = { element: <ChangePasswordPage /> };
