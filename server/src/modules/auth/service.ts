import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { Types } from "mongoose";
import { ApiError } from "../../utils/http.js";
import { Session, User, type UserShape } from "./models.js";
import { hashPassword, verifyPassword } from "./password.js";
import { createAccessToken } from "./token.js";

const refreshLifetimeMs = 30 * 24 * 60 * 60 * 1000;

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
};

export type AuthResult = {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
};

type Account = UserShape & { _id: Types.ObjectId };

function publicUser(user: Account): PublicUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role
  };
}

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function secureHashMatch(savedHash: string, candidate: string) {
  const saved = Buffer.from(savedHash, "hex");
  const candidateHash = Buffer.from(hash(candidate), "hex");
  return saved.length === candidateHash.length && timingSafeEqual(saved, candidateHash);
}

function parseRefreshToken(value?: string) {
  const match = /^([a-f0-9]{24})\.([A-Za-z0-9_-]{43})$/.exec(value ?? "");
  return match ? { sessionId: match[1]!, secret: match[2]! } : null;
}

function invalidSession() {
  return new ApiError(401, "Invalid or expired session");
}

export async function startSession(user: Account): Promise<AuthResult> {
  const secret = randomBytes(32).toString("base64url");
  const session = await Session.create({
    userId: user._id,
    tokenHash: hash(secret),
    expiresAt: new Date(Date.now() + refreshLifetimeMs)
  });

  return {
    user: publicUser(user),
    accessToken: await createAccessToken(
      user._id.toString(),
      session._id.toString()
    ),
    refreshToken: `${session._id.toString()}.${secret}`
  };
}

export async function registerUser(
  name: string,
  email: string,
  password: string
) {
  const passwordHash = await hashPassword(password);
  const user = await User.create({ name, email, passwordHash });
  return startSession(user as unknown as Account);
}

export async function loginUser(email: string, password: string) {
  const user = await User.findOne({ email }).select("+passwordHash");

  if (
    !user ||
    user.isDisabled ||
    !user.passwordHash ||
    !(await verifyPassword(user.passwordHash, password))
  ) {
    throw new ApiError(401, "Invalid email or password");
  }

  return startSession(user as unknown as Account);
}

export async function refreshSession(cookie?: string): Promise<AuthResult> {
  const parsed = parseRefreshToken(cookie);
  if (!parsed) throw invalidSession();

  const session = await Session.findById(parsed.sessionId).select("+tokenHash");
  const now = new Date();

  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= now ||
    !secureHashMatch(session.tokenHash, parsed.secret)
  ) {
    throw invalidSession();
  }

  const user = await User.findById(session.userId);
  if (!user || user.isDisabled) throw invalidSession();

  const nextSecret = randomBytes(32).toString("base64url");
  const nextExpiry = new Date(now.getTime() + refreshLifetimeMs);

  const updated = await Session.updateOne(
    {
      _id: session._id,
      tokenHash: session.tokenHash,
      revokedAt: null,
      expiresAt: { $gt: now }
    },
    {
      $set: {
        tokenHash: hash(nextSecret),
        expiresAt: nextExpiry
      }
    }
  );

  if (updated.modifiedCount !== 1) throw invalidSession();

  return {
    user: publicUser(user as unknown as Account),
    accessToken: await createAccessToken(
      user._id.toString(),
      session._id.toString()
    ),
    refreshToken: `${session._id.toString()}.${nextSecret}`
  };
}

export async function revokeSession(cookie?: string) {
  const parsed = parseRefreshToken(cookie);
  if (!parsed) return;

  const session = await Session.findById(parsed.sessionId).select("+tokenHash");
  if (!session || !secureHashMatch(session.tokenHash, parsed.secret)) return;

  await Session.updateOne(
    { _id: session._id, tokenHash: session.tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}
