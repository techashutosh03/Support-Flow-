import { Router, type CookieOptions, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { env } from "../../config/env.js";
import { authenticate } from "../../middleware/auth.js";
import { ApiError, asyncHandler } from "../../utils/http.js";
import { loginWithGoogle } from "./google.js";
import { completePasswordReset, requestPasswordReset } from "./recovery.js";
import { loginUser, refreshSession, registerUser, revokeSession } from "./service.js";

const router = Router();
const dayMs = 24 * 60 * 60 * 1000;
const cookieName = env.NODE_ENV === "production" ? "__Secure-sf_refresh" : "sf_refresh";

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: env.COOKIE_SAME_SITE,
  path: "/api/v1/auth"
};

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false
});

const recoveryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false
});

const sameOrigin = (req: import("express").Request, _res: Response, next: import("express").NextFunction) => {
  if (req.get("origin") !== env.CLIENT_ORIGIN) {
    next(new ApiError(403, "Invalid request origin"));
    return;
  }
  next();
};

const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(254).transform((v) => v.toLowerCase()),
    password: z.string().min(12).max(128)
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().email().max(254).transform((v) => v.toLowerCase()),
    password: z.string().min(1).max(128)
  })
  .strict();

router.post(
  "/register",
  authLimiter,
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const result = await registerUser(input.name, input.email, input.password);

    setRefreshCookie(res, result.refreshToken);
    res.status(201).json({ user: result.user, accessToken: result.accessToken });
  })
);

router.post(
  "/login",
  authLimiter,
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const result = await loginUser(input.email, input.password);

    setRefreshCookie(res, result.refreshToken);
    res.json({ user: result.user, accessToken: result.accessToken });
  })
);

router.post(
  "/google",
  authLimiter,
  asyncHandler(async (req, res) => {
    const { credential } = z
      .object({ credential: z.string().min(1).max(8192) })
      .strict()
      .parse(req.body);

    const result = await loginWithGoogle(credential);

    setRefreshCookie(res, result.refreshToken);
    res.json({ user: result.user, accessToken: result.accessToken });
  })
);

router.post(
  "/refresh",
  sameOrigin,
  authLimiter,
  asyncHandler(async (req, res) => {
    const result = await refreshSession(req.cookies?.[cookieName]);

    setRefreshCookie(res, result.refreshToken);
    res.json({ user: result.user, accessToken: result.accessToken });
  })
);

router.post(
  "/logout",
  sameOrigin,
  asyncHandler(async (req, res) => {
    await revokeSession(req.cookies?.[cookieName]);
    res.clearCookie(cookieName, cookieOptions);
    res.status(204).end();
  })
);

router.post(
  "/forgot-password",
  recoveryLimiter,
  asyncHandler(async (req, res) => {
    const { email } = z
      .object({
        email: z.string().trim().email().max(254).transform((v) => v.toLowerCase())
      })
      .strict()
      .parse(req.body);

    await requestPasswordReset(email);
    res.status(202).json({
      message: "If an account exists, reset instructions will be sent."
    });
  })
);

router.post(
  "/reset-password",
  recoveryLimiter,
  asyncHandler(async (req, res) => {
    const input = z
      .object({
        token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
        password: z.string().min(12).max(128)
      })
      .strict()
      .parse(req.body);

    await completePasswordReset(input.token, input.password);
    res.status(204).end();
  })
);

router.get("/me", authenticate, (_req, res) => {
  res.json({ user: res.locals.authUser });
});

function setRefreshCookie(res: Response, token: string) {
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: 30 * dayMs });
}

export default router;
