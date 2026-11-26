import { OAuth2Client } from "google-auth-library";
import { env } from "../../config/env.js";
import { ApiError } from "../../utils/http.js";
import { User, type UserShape } from "./models.js";
import { startSession } from "./service.js";
import type { Types } from "mongoose";

const client = new OAuth2Client();

export async function loginWithGoogle(credential: string) {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new ApiError(503, "Google login is not configured");
  }

  const ticket = await client
    .verifyIdToken({
      idToken: credential,
      audience: env.GOOGLE_CLIENT_ID
    })
    .catch(() => {
      throw new ApiError(401, "Invalid Google credential");
    });

  const payload = ticket.getPayload();
  const googleId = payload?.sub;
  const email = payload?.email?.toLowerCase();

  if (!googleId || !email || payload.email_verified !== true) {
    throw new ApiError(401, "Google account email must be verified");
  }

  let user = await User.findOne({ googleId });

  if (!user) {
    user = await User.findOne({ email }).select("+googleId");

    if (user) {
      if (user.googleId && user.googleId !== googleId) {
        throw new ApiError(409, "This account is linked to another Google account");
      }

      user.googleId = googleId;
      user.emailVerified = true;
      await user.save();
    } else {
      user = await User.create({
        name: payload.name?.trim().slice(0, 80) || email.split("@")[0]!,
        email,
        googleId,
        emailVerified: true
      });
    }
  }

  if (user.isDisabled) throw new ApiError(401, "Account unavailable");

  return startSession(user as unknown as UserShape & { _id: Types.ObjectId });
}
