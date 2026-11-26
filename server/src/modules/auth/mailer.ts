import nodemailer from "nodemailer";
import { env } from "../../config/env.js";
import { ApiError } from "../../utils/http.js";

export function assertMailerConfigured() {
  if (
    !env.MAIL_HOST ||
    !env.MAIL_PORT ||
    !env.MAIL_USER ||
    !env.MAIL_PASSWORD ||
    !env.MAIL_FROM
  ) {
    throw new ApiError(503, "Password-reset email is not configured");
  }
}

export async function sendPasswordResetEmail(to: string, link: string) {
  assertMailerConfigured();

  const transport = nodemailer.createTransport({
    host: env.MAIL_HOST!,
    port: env.MAIL_PORT!,
    secure: env.MAIL_PORT === 465,
    auth: {
      user: env.MAIL_USER!,
      pass: env.MAIL_PASSWORD!
    }
  });

  await transport.sendMail({
    from: env.MAIL_FROM!,
    to,
    subject: "Reset your SupportFlow password",
    text: `Use this one-time link to reset your password:\n\n${link}\n\nThe link expires in 30 minutes.`
  });
}
