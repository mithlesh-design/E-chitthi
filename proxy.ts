import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

// Next 16 proxy convention (formerly middleware). Route protection is driven by
// the `authorized` callback in auth.config.ts.
export default NextAuth(authConfig).auth;

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
};
