import { createHash, randomBytes } from "node:crypto";
import { env } from "../../config/env.js";
import { ApiError } from "../../utils/http.js";
import { PasswordReset, Session, User } from "./models.js";
import { assertMailerConfigured, sendPasswordResetEmail } from "./mailer.js";
import { hashPassword } from "./password.js";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function requestPasswordReset(email: string) {
  assertMailerConfigured();

  const user = await User.findOne({ email, isDisabled: false }).select("email");
  if (!user) return;

  const now = new Date();
  await PasswordReset.updateMany(
    { userId: user._id, usedAt: null },
    { $set: { usedAt: now } }
  );

  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);

  await PasswordReset.create({
    userId: user._id,
    tokenHash,
    expiresAt: new Date(now.getTime() + 30 * 60 * 1000)
  });

  const link = new URL("/reset-password", env.CLIENT_ORIGIN);
  link.hash = `token=${token}`;

  try {
    await sendPasswordResetEmail(user.email, link.toString());
  } catch {
    await PasswordReset.updateOne(
      { tokenHash },
      { $set: { usedAt: new Date() } }
    ).catch(() => undefined);

    console.error("Password-reset email delivery failed");
  }
}

export async function completePasswordReset(token: string, password: string) {
  const tokenHash = hashToken(token);
  const now = new Date();

  const reset = await PasswordReset.findOneAndUpdate(
    { tokenHash, usedAt: null, expiresAt: { $gt: now } },
    { $set: { usedAt: now } },
    { new: true }
  );

  if (!reset) throw new ApiError(400, "Invalid or expired reset link");

  const passwordHash = await hashPassword(password);

  const updated = await User.updateOne(
    { _id: reset.userId, isDisabled: false },
    { $set: { passwordHash, emailVerified: true } }
  );

  if (updated.matchedCount !== 1) {
    throw new ApiError(400, "Invalid or expired reset link");
  }

  await Session.updateMany(
    { userId: reset.userId, revokedAt: null },
    { $set: { revokedAt: now } }
  );

  await PasswordReset.updateMany(
    { userId: reset.userId, usedAt: null },
    { $set: { usedAt: now } }
  );
}
