import type { NextAuthConfig } from "next-auth";
import { homeAreaForRole, type Role } from "@/lib/rbac";

/* Edge-safe config: no database, no bcrypt. Imported by middleware and by the
   full auth.ts. Route-group protection lives in the `authorized` callback. */

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
  providers: [], // real providers added in auth.ts (Node runtime)
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = (user as { role?: Role }).role;
        token.departmentId = (user as { departmentId?: string | null }).departmentId ?? null;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        if (token.sub) session.user.id = token.sub;
        session.user.role = token.role as Role | undefined;
        session.user.departmentId = (token.departmentId as string | null) ?? null;
      }
      return session;
    },
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const role = auth?.user?.role as Role | undefined;

      // public areas
      const isPublic =
        pathname === "/" ||
        pathname.startsWith("/login") ||
        pathname.startsWith("/track") || // citizen status lookup
        pathname.startsWith("/submit"); // citizen submission
      if (isPublic) return true;

      if (!auth?.user) return false; // force sign-in

      // department users may only reach /dept/*
      if (pathname.startsWith("/dept")) {
        return role ? homeAreaForRole(role) === "dept" : false;
      }
      // office/admin areas closed to department users
      if (pathname.startsWith("/office") || pathname.startsWith("/admin")) {
        return role ? homeAreaForRole(role) === "office" : false;
      }
      return true;
    },
  },
} satisfies NextAuthConfig;
