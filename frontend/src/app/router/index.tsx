import { lazy, Suspense } from "react";
import {
  createBrowserRouter,
  RouterProvider,
} from "react-router-dom";

import { AppLayout } from "~app/layout";
import { loginPageRoute } from "~pages/login-page";
import { changePasswordPageRoute } from "~pages/change-password-page";
import { ConferencePage } from "~pages/conference-page";
import { ProgramPage } from "~pages/program-page";
import { SubmissionPage } from "~pages/submission-page";
import { SupportPage } from "~pages/support-page";
import { OfferPage } from "~pages/support-page/ui/legal/OfferPage";
import { PrivacyPage } from "~pages/support-page/ui/legal/PrivacyPage";
import { ReportPage } from "~pages/support-page/ui/ReportPage";
import { TalkPage } from "~pages/talk-page";
import { NotFoundPage } from "~pages/not-found-page";
import { pathKeys } from "~shared/lib";
import { RoleGuard } from "./RoleGuard";

// Visitors never open these two, so their code is loaded only on demand
const JuryPage = lazy(() => import("~pages/jury-page").then((m) => ({ default: m.JuryPage })));
const AdminPage = lazy(() => import("~pages/admin-page").then((m) => ({ default: m.AdminPage })));

const loading = <p role="status" className="py-24 text-center text-brand">Загрузка…</p>;

const router = createBrowserRouter([
  {
    path: pathKeys.login,
    ...loginPageRoute,
  },
  {
    path: pathKeys.changePassword,
    ...changePasswordPageRoute,
  },
  {
    path: pathKeys.root,
    element: <AppLayout />,
    errorElement: (
      <div className="min-h-screen bg-brand-deep text-white px-4 sm:px-8 py-20 flex flex-col justify-center">
        <div className="w-full max-w-3xl mx-auto">
          <h1 className="font-display font-semibold text-4xl sm:text-6xl tracking-[-0.03em]">Страница не открылась</h1>
          <p className="mt-4 text-lg text-white/85">Обновите её. Если не поможет, вернитесь на главную: ваши данные не пропали.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={() => window.location.reload()} className="btn-gold">
              Обновить страницу
            </button>
            <a href="/" className="btn-on-dark">
              На главную
            </a>
          </div>
        </div>
      </div>
    ),
    children: [
      {
        index: true,
        element: (
          <RoleGuard allowedRoles={["student", "guest"]}>
            <ConferencePage />
          </RoleGuard>
        ),
      },
      {
        path: pathKeys.program,
        element: (
          <RoleGuard allowedRoles={["student", "guest"]}>
            <ProgramPage />
          </RoleGuard>
        ),
      },
      {
        path: pathKeys.conference.route,
        element: (
          <RoleGuard allowedRoles={["student", "guest"]}>
            <ProgramPage />
          </RoleGuard>
        ),
      },
      {
        path: pathKeys.submission,
        element: (
          <RoleGuard allowedRoles={["student", "guest"]}>
            <SubmissionPage />
          </RoleGuard>
        ),
      },
      {
        path: pathKeys.support,
        element: (
          <RoleGuard allowedRoles={["student", "guest"]}>
            <SupportPage />
          </RoleGuard>
        ),
      },
      // Public documents: open to everyone, whatever the role
      { path: pathKeys.supportOffer, element: <OfferPage /> },
      { path: pathKeys.supportPrivacy, element: <PrivacyPage /> },
      { path: pathKeys.supportReport, element: <ReportPage /> },
      {
        path: pathKeys.talk.route,
        element: (
          <RoleGuard allowedRoles={["student", "guest", "jury", "admin"]}>
            <TalkPage />
          </RoleGuard>
        ),
      },
      {
        path: pathKeys.jury,
        element: (
          <RoleGuard allowedRoles={["jury"]}>
            <Suspense fallback={loading}>
              <JuryPage />
            </Suspense>
          </RoleGuard>
        ),
      },
      {
        path: pathKeys.admin,
        element: (
          <RoleGuard allowedRoles={["admin"]}>
            <Suspense fallback={loading}>
              <AdminPage />
            </Suspense>
          </RoleGuard>
        ),
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}