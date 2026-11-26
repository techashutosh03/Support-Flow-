import { jwtVerify, SignJWT } from "jose";
import { env } from "../../config/env.js";

const key = new TextEncoder().encode(env.JWT_SECRET);

export type AccessIdentity = {
  userId: string;
  sessionId: string;
};

export function createAccessToken(
  userId: string,
  sessionId: string
): Promise<string> {
  return new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer("supportflow")
    .setAudience("supportflow-api")
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(key);
}

export async function verifyAccessToken(
  token: string
): Promise<AccessIdentity | null> {
  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
      issuer: "supportflow",
      audience: "supportflow-api"
    });

    if (typeof payload.sub !== "string" || typeof payload.sid !== "string") {
      return null;
    }

    return { userId: payload.sub, sessionId: payload.sid };
  } catch {
    return null;
  }
}
