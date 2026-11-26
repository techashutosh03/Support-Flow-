import "dotenv/config";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDatabase } from "../config/database.js";
import { User } from "../modules/auth/models.js";
import { hashPassword } from "../modules/auth/password.js";

const input = z
  .object({
    ADMIN_EMAIL: z.string().email().transform((v) => v.toLowerCase()),
    ADMIN_NAME: z.string().min(2).max(80),
    ADMIN_PASSWORD: z.string().min(12).max(128)
  })
  .parse(process.env);

try {
  await connectDatabase();

  const passwordHash = await hashPassword(input.ADMIN_PASSWORD);

  await User.findOneAndUpdate(
    { email: input.ADMIN_EMAIL },
    {
      $set: {
        name: input.ADMIN_NAME,
        email: input.ADMIN_EMAIL,
        passwordHash,
        role: "admin",
        emailVerified: true,
        isDisabled: false
      }
    },
    { upsert: true, new: true, runValidators: true }
  );

  console.info(`Admin account provisioned for ${input.ADMIN_EMAIL}`);
} catch (error) {
  console.error("Could not provision admin:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
