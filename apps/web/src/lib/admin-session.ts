import "server-only";
import { cookies } from "next/headers";
import { ADMIN_COOKIE } from "./admin-cookie";

export async function getAdminToken(): Promise<string | null> {
  return (await cookies()).get(ADMIN_COOKIE)?.value ?? null;
}

/** Só em Server Function ou Route Handler. `strict`: o cookie nunca acompanha um link vindo de fora. */
export async function setAdminSession(token: string, expiresAt: string): Promise<void> {
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function clearAdminSession(): Promise<void> {
  (await cookies()).delete(ADMIN_COOKIE);
}
