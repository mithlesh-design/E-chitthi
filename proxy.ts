import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

// Next 16 proxy convention (formerly middleware). Route protection is driven by
// the `authorized` callback in auth.config.ts.
export default NextAuth(authConfig).auth;

export const config = {
  // API routes self-guard (server-side permission checks / CRON_SECRET);
  // exclude them so the auth proxy doesn't redirect machine callers.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
