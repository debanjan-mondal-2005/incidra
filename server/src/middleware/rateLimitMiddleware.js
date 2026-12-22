import { rateLimit } from "express-rate-limit";

export const createLoginRateLimiter = (options = {}) => {
    return rateLimit({
        windowMs: options.windowMs ?? 15 * 60 * 1000,
        limit: options.limit ?? 10,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (_req, res) => {
            res.status(429).json({
                success: false,
                message: "Too many login attempts. Please try again later."
            });
        }
    });
};

export const loginRateLimiter = createLoginRateLimiter();
