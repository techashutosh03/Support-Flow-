import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { Session, User, type UserRole } from "../modules/auth/models.js";
import { verifyAccessToken } from "../modules/auth/token.js";
import { ApiError, asyncHandler } from "../utils/http.js";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

export const authenticate = asyncHandler(async (_req, res, next) => {
  const match = /^Bearer\s+([^\s]+)$/i.exec(
    res.req.get("authorization") ?? ""
  );
  const token = match?.[1];

  if (!token) throw new ApiError(401, "Authentication required");

  const identity = await verifyAccessToken(token);

  if (
    !identity ||
    !Types.ObjectId.isValid(identity.userId) ||
    !Types.ObjectId.isValid(identity.sessionId)
  ) {
    throw new ApiError(401, "Invalid or expired access token");
  }

  const activeSession = await Session.exists({
    _id: identity.sessionId,
    userId: identity.userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() }
  });

  if (!activeSession) throw new ApiError(401, "Session expired or revoked");

  const user = await User.findById(identity.userId).select(
    "name email role isDisabled"
  );

  if (!user || user.isDisabled) throw new ApiError(401, "Account unavailable");

  res.locals.authUser = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role
  } satisfies AuthUser;

  next();
});

export function requireRole(...roles: UserRole[]): RequestHandler {
  return (_req, res, next) => {
    const user = res.locals.authUser as AuthUser | undefined;

    if (!user) return next(new ApiError(401, "Authentication required"));
    if (!roles.includes(user.role)) {
      return next(new ApiError(403, "Insufficient permissions"));
    }

    next();
  };
}
