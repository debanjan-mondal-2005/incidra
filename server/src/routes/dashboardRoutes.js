import { Router } from "express";
import { getDashboardStatsHandler } from "../controllers/dashboardController.js";
import { authenticate, authorizeRoles } from "../middleware/authMiddleware.js";
import { validateDashboardQuery } from "../middleware/validateDashboard.js";

const router = Router();

router.use(authenticate);

router.get("/stats", authorizeRoles("admin", "engineer"), validateDashboardQuery, getDashboardStatsHandler);

export default router;
