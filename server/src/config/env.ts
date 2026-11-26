import "dotenv/config";
import { z } from "zod";

const schema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().positive().default(5000),
    MONGODB_URI: z
      .string()
      .min(1)
      .default("mongodb://127.0.0.1:27017/supportflow"),
    CLIENT_ORIGIN: z.string().url().default("http://localhost:5173"),
    JWT_SECRET: z
      .string()
      .min(32)
      .refine((value) => !value.startsWith("REPLACE"), "Set a real JWT_SECRET"),
    COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),

    GOOGLE_CLIENT_ID: z.string().min(1).optional(),

    MAIL_HOST: z.string().min(1).optional(),
    MAIL_PORT: z.coerce.number().int().positive().optional(),
    MAIL_USER: z.string().min(1).optional(),
    MAIL_PASSWORD: z.string().min(1).optional(),
    MAIL_FROM: z.string().email().optional()
  })
  .superRefine((value, context) => {
    const mail = [
      value.MAIL_HOST,
      value.MAIL_PORT,
      value.MAIL_USER,
      value.MAIL_PASSWORD,
      value.MAIL_FROM
    ];

    const configured = mail.filter((item) => item !== undefined).length;

    if (configured !== 0 && configured !== mail.length) {
      context.addIssue({
        code: "custom",
        path: ["MAIL_HOST"],
        message: "Set all SMTP values or leave all of them unset"
      });
    }
  });

export const env = schema.parse(process.env);
