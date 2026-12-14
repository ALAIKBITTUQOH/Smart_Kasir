import { SignJWT, jwtVerify } from "jose";
import type { UserRole } from "./permissions";

export const SESSION_COOKIE_NAME = "smartkasir_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12 jam (1 hari operasional toko)

export interface SessionPayload {
  userId: string;
  username: string;
  name: string;
  role: UserRole;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "AUTH_SECRET belum dikonfigurasi atau kurang dari 32 karakter di environment server."
      );
    }
    return new TextEncoder().encode(
      "smartkasir-dev-only-secret-change-in-production-32bytes"
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    username: payload.username,
    name: payload.name,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.sub !== "string" ||
      typeof payload.username !== "string" ||
      typeof payload.name !== "string" ||
      (payload.role !== "ADMIN" && payload.role !== "CASHIER")
    ) {
      return null;
    }
    return {
      userId: payload.sub,
      username: payload.username,
      name: payload.name,
      role: payload.role,
    };
  } catch {
    return null;
  }
}
