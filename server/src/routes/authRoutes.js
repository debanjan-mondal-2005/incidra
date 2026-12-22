import { Router } from "express";
import { getProfile, login, logout, register } from "../controllers/authController.js";
import { authenticate, authorizeRoles } from "../middleware/authMiddleware.js";
import { loginRateLimiter } from "../middleware/rateLimitMiddleware.js";
import { validateLogin, validateRegister } from "../middleware/validateAuth.js";

const router = Router();

router.post("/register", validateRegister, register);
router.post("/login", loginRateLimiter, validateLogin, login);
router.post("/logout", authenticate, logout);
router.get("/me", authenticate, authorizeRoles("admin", "engineer"), getProfile);

export default router;
