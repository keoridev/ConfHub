export const pathKeys = {
  root: "/",
  program: "/program",
  login: "/login",
  submission: "/submission",
  support: "/support",
  supportOffer: "/support/offer",
  supportPrivacy: "/support/privacy",
  supportReport: "/support/report",
  jury: "/jury",
  dashboard: "/dashboard",
  admin: "/admin",
  changePassword: "/change-password",
  
  conference: {
    route: "/conference/:conferenceId",
    build: (conferenceId: string) => `/conference/${conferenceId}`,
  },
  
  talk: {
    route: "/talk/:talkId",
    build: (talkId: string) => `/talk/${talkId}`,
  },
} as const;