import argon2 from "argon2";

const passwordOptions = {
  type: argon2.argon2id,
  memoryCost: 65_536,
  timeCost: 3,
  parallelism: 1
} as const;

export const hashPassword = (password: string) =>
  argon2.hash(password, passwordOptions);

export const verifyPassword = (hash: string, password: string) =>
  argon2.verify(hash, password);
