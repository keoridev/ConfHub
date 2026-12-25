import { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { CalendarDays, FilePenLine, HandCoins, Home, LogIn, LogOut, Shield, Scale } from "lucide-react";
import { toast } from "sonner";
import { useConferencePage, useSubmissions } from "~entities/conference";
import { useCurrentUserQuery, useLogout } from "~entities/talk/api/queries";
import { pathKeys } from "~shared/lib";
import { ConfirmLogoutModal } from "~shared/ui";

const roleLabel = (user?: { role: string; position?: string } | null) =>
  user?.role === "admin" ? "Оргкомитет" : user?.role === "jury" ? "Жюри" : user?.position ? "Участник" : "Студент";

/** Header with all sections on a computer; on a phone the sections move to the bottom, under the thumb */
export function AppNavigation() {
  const { data: user } = useCurrentUserQuery();
  const { page } = useConferencePage();
  const logout = useLogout();
  const submissions = useSubmissions();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);

  const home = { to: pathKeys.root, label: "Главная", icon: Home };
  const program = { to: pathKeys.program, label: "Программа", icon: CalendarDays };
  const submission = {
    to: pathKeys.submission,
    label: submissions.isOpen || user?.role === "admin" ? "Подать заявку" : "Мои заявки",
    short: submissions.isOpen || user?.role === "admin" ? "Заявка" : "Заявки",
    icon: FilePenLine,
  };
  const jury = { to: pathKeys.jury, label: "Жюри", icon: Scale };
  const links: { to: string; label: string; short?: string; icon: typeof Home }[] =
    user?.role === "admin"
      ? [home, program, submission, jury, { to: pathKeys.admin, label: "Управление", short: "Админ", icon: Shield }]
      : user?.role === "jury"
      ? [jury]
      : [
          home,
          program,
          // After the deadline students still need their own talks; guests have nothing to do there
          ...(submissions.isOpen || user ? [submission] : []),
          { to: pathKeys.support, label: "Поддержать", icon: HandCoins },
        ];

  return (
    <>
      <header className="sticky top-0 z-40 bg-white border-b border-brand/12 [view-transition-name:header]">
        <div
          className={`${
            pathname.startsWith(pathKeys.admin) ? "max-w-[100rem]" : "max-w-7xl"
          } mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center gap-6 lg:gap-10`}
        >
          <NavLink
            to={user?.role === "jury" ? pathKeys.jury : pathKeys.root}
            viewTransition
            className="flex items-center gap-2.5 shrink-0 min-w-0"
          >
            <img src="/logo-mark.png" alt="" className="size-9 rounded-lg" />
            <span className="leading-tight min-w-0">
              <span className="block font-display font-bold text-brand tracking-tight">Conf-Hub</span>
              <span className="block text-xs text-brand/75 truncate max-w-40">{page.shortName}</span>
            </span>
          </NavLink>

          <nav aria-label="Основная навигация" className="hidden md:flex self-stretch gap-1 lg:gap-2 min-w-0">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                viewTransition
                end={l.to === pathKeys.root}
                className={({ isActive }) =>
                  `relative flex items-center px-3 text-[0.9375rem] whitespace-nowrap transition-colors ${
                    isActive ? "font-bold text-brand" : "font-medium text-brand/75 hover:text-brand"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {l.label}
                    {isActive && (
                      <span
                        aria-hidden
                        className="absolute inset-x-3 bottom-0 h-1 rounded-t-full bg-gold [view-transition-name:nav-mark]"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto shrink-0">
            {user ? (
              <div className="flex items-center gap-3">
                <div className="text-right leading-tight hidden sm:block md:hidden lg:block">
                  <p className="text-sm font-bold text-brand max-w-44 truncate" title={user.fullName}>
                    {user.fullName || user.login}
                  </p>
                  <p className="text-xs text-brand/75">
                    {roleLabel(user)}
                    {user.groupName ? `, ${user.groupName}` : ""}
                  </p>
                </div>
                <button type="button" onClick={() => setIsLogoutOpen(true)} className="btn-line min-h-10! px-3! text-sm">
                  <LogOut aria-hidden className="size-4" />
                  Выйти
                </button>
              </div>
            ) : (
              <NavLink to={pathKeys.login} className="btn-brand min-h-10! px-4! text-sm">
                <LogIn aria-hidden className="size-4" />
                Войти
              </NavLink>
            )}
          </div>
        </div>
      </header>

      {links.length > 1 && (
        <nav
          aria-label="Разделы"
          className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white border-t border-brand/15 pb-[env(safe-area-inset-bottom)] [view-transition-name:tabbar]"
        >
          <div className="flex h-16 px-1">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                viewTransition
                end={l.to === pathKeys.root}
                className={({ isActive }) =>
                  `flex-1 min-w-0 flex flex-col items-center justify-center gap-1 text-xs ${
                    isActive ? "font-bold text-brand" : "font-medium text-brand/75"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={`px-3.5 py-0.5 rounded-full transition-colors ${isActive ? "bg-gold" : ""}`}>
                      <l.icon aria-hidden className="size-5" />
                    </span>
                    <span className="truncate max-w-full">{l.short ?? l.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}

      <ConfirmLogoutModal
        isOpen={isLogoutOpen}
        onClose={() => setIsLogoutOpen(false)}
        onConfirm={() => {
          logout();
          setIsLogoutOpen(false);
          toast.info("Вы вышли из аккаунта");
          navigate(pathKeys.root);
        }}
        userName={user?.fullName || (user?.login ? `@${user.login}` : undefined)}
        userRole={roleLabel(user)}
      />
    </>
  );
}
