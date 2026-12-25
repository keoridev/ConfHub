import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useCurrentUserQuery, useLoginMutation, useRegisterMutation } from "~entities/talk/api/queries";
import type { User } from "~entities/talk/model/types";
import { pathKeys } from "~shared/lib";
import { apiError } from "~shared/lib/apiError";
import { Field, PasswordField } from "~shared/ui";
import { AuthScreen } from "~widgets/conference-view";

type Mode = "login" | "register";

/** Where a person goes after signing in; only addresses of this site are allowed */
function homeFor(user: User, redirect: string | null) {
  if (user.mustChangePassword) return pathKeys.changePassword;
  if (redirect && /^\/(?![/\\])/.test(redirect)) return redirect;
  return user.role === "admin" ? pathKeys.admin : user.role === "jury" ? pathKeys.jury : pathKeys.submission;
}

export function LoginPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data: user } = useCurrentUserQuery();
  const mode: Mode = params.get("tab") === "register" ? "register" : "login";
  const redirect = params.get("redirect");

  // Already signed in, or has just signed in below
  useEffect(() => {
    if (user) navigate(homeFor(user, redirect), { replace: true });
  }, [user, redirect, navigate]);

  const setMode = (next: Mode) => {
    const p = new URLSearchParams(params);
    p.set("tab", next);
    setParams(p, { replace: true });
  };

  return (
    <AuthScreen>
      <div role="group" aria-label="Вход или регистрация" className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-brand/10">
        {(["login", "register"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={m === mode}
            onClick={() => setMode(m)}
            className={`h-11 rounded-xl font-bold cursor-pointer transition-colors ${m === mode ? "bg-white" : "text-brand/85 hover:bg-white/50"}`}
          >
            {m === "login" ? "Вход" : "Регистрация"}
          </button>
        ))}
      </div>
      {mode === "login" ? <LoginForm /> : <RegisterForm />}
    </AuthScreen>
  );
}

function FormError({ children }: { children: string }) {
  return (
    <p role="alert" className="rounded-xl bg-red-50 text-red-900 font-semibold p-4">
      {children}
    </p>
  );
}

function LoginForm() {
  const login = useLoginMutation();
  const [form, setForm] = useState({ login: "", password: "" });
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const { user } = await login.mutateAsync(form);
      toast.success(`Здравствуйте, ${user.fullName || user.login}!`);
    } catch (err) {
      setError(apiError(err, "Не получилось войти. Проверьте логин, пароль и связь с интернетом."));
    }
  };

  return (
    <form onSubmit={submit} className="mt-8 space-y-5">
      <h1 className="font-display font-semibold text-3xl sm:text-4xl tracking-[-0.03em]">С возвращением</h1>
      <Field label="Логин">
        <input
          required
          className="field"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={form.login}
          onChange={(e) => setForm({ ...form, login: e.target.value })}
        />
      </Field>
      <PasswordField
        label="Пароль"
        autoComplete="current-password"
        value={form.password}
        onChange={(e) => setForm({ ...form, password: e.target.value })}
      />
      {error && <FormError>{error}</FormError>}
      <button type="submit" disabled={login.isPending} className="btn-gold w-full">
        {login.isPending ? "Входим…" : "Войти"}
      </button>
      <p className="text-brand/80">Забыли пароль? Обратитесь в оргкомитет, вам выдадут временный.</p>
    </form>
  );
}

function RegisterForm() {
  const register = useRegisterMutation();
  const [isStudent, setIsStudent] = useState(true);
  const [form, setForm] = useState({
    fullName: "",
    university: "",
    group: "",
    position: "",
    login: "",
    email: "",
    password: "",
    repeat: "",
  });
  const [error, setError] = useState("");
  const input = (name: keyof typeof form) => ({
    className: "field",
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [name]: e.target.value }),
  });

  const problem = () => {
    if (!form.fullName.trim()) return "Напишите фамилию и имя";
    if (isStudent && !form.group.trim()) return "Напишите учебную группу";
    if (!isStudent && !form.position.trim()) return "Напишите должность или учёную степень";
    if (!form.login.trim()) return "Придумайте логин";
    if (form.password.length < 6) return "В пароле должно быть не меньше 6 символов";
    if (form.password !== form.repeat) return "Пароли не совпадают";
    return "";
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = problem();
    setError(found);
    if (found) return;
    try {
      const { user } = await register.mutateAsync({
        fullName: form.fullName.trim(),
        login: form.login.trim(),
        password: form.password,
        university: form.university.trim() || undefined,
        participantType: isStudent ? "student" : "participant",
        groupName: isStudent ? form.group.trim() : undefined,
        position: isStudent ? undefined : form.position.trim(),
        email: form.email.trim() || undefined,
      });
      toast.success(`Аккаунт создан. Здравствуйте, ${user.fullName || user.login}!`);
    } catch (err) {
      setError(apiError(err, "Аккаунт не создан. Возможно, такой логин уже занят."));
    }
  };

  return (
    <form onSubmit={submit} noValidate className="mt-8 space-y-5">
      <h1 className="font-display font-semibold text-3xl sm:text-4xl tracking-[-0.03em]">Аккаунт докладчика</h1>
      <p className="text-brand/85 leading-relaxed">
        Нужен, чтобы подать заявку и следить за решением жюри. Программу можно смотреть и без него.
      </p>

      <div role="radiogroup" aria-label="Кто вы" className="grid grid-cols-2 gap-3">
        {[
          { on: true, name: "Студент", note: "указывает группу" },
          { on: false, name: "Преподаватель или гость", note: "указывает должность" },
        ].map((o) => (
          <button
            key={o.name}
            type="button"
            role="radio"
            aria-checked={isStudent === o.on}
            onClick={() => setIsStudent(o.on)}
            className={`rounded-xl px-4 py-3 text-left cursor-pointer bg-white transition-shadow ${
              isStudent === o.on ? "ring-2 ring-brand" : "ring-1 ring-brand/25 hover:ring-brand/60"
            }`}
          >
            <span className="block font-bold leading-snug">{o.name}</span>
            <span className="block text-sm text-brand/80">{o.note}</span>
          </button>
        ))}
      </div>

      <Field label="Фамилия, имя, отчество">
        <input autoComplete="name" {...input("fullName")} />
      </Field>
      <div className="grid sm:grid-cols-2 gap-5">
        {isStudent ? (
          <Field label="Учебная группа">
            <input placeholder="ИС-22" {...input("group")} />
          </Field>
        ) : (
          <Field label="Должность или степень">
            <input placeholder="Доцент кафедры" {...input("position")} />
          </Field>
        )}
        <Field label="Вуз или колледж">
          <input autoComplete="organization" placeholder="Можно не заполнять" {...input("university")} />
        </Field>
        <Field label="Логин" hint="С ним вы будете входить на сайт.">
          <input autoComplete="username" autoCapitalize="none" spellCheck={false} {...input("login")} />
        </Field>
        <Field label="Почта" hint="Можно не заполнять.">
          <input type="email" autoComplete="email" {...input("email")} />
        </Field>
        <PasswordField label="Пароль" hint="Не меньше 6 символов." autoComplete="new-password" {...input("password")} />
        <PasswordField label="Пароль ещё раз" autoComplete="new-password" {...input("repeat")} />
      </div>
      {error && <FormError>{error}</FormError>}
      <button type="submit" disabled={register.isPending} className="btn-gold w-full">
        {register.isPending ? "Создаём аккаунт…" : "Зарегистрироваться"}
      </button>
    </form>
  );
}

export const loginPageRoute = { element: <LoginPage /> };
