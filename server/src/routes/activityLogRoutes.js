import { Router } from "express";
import {
    getActivityLogByIdHandler,
    getIncidentActivityLogsHandler,
    getServiceActivityLogsHandler,
    getUserActivityLogsHandler,
    listActivityLogsHandler
} from "../controllers/activityLogController.js";
import { authenticate, authorizeRoles } from "../middleware/authMiddleware.js";
import {
    validateEntityIdParam,
    validateListActivityLogsQuery
} from "../middleware/validateActivityLog.js";

const router = Router();

router.use(authenticate);

router.get(
    "/",
    authorizeRoles("admin", "engineer"),
    validateListActivityLogsQuery,
    listActivityLogsHandler
);

router.get(
    "/incident/:incidentId",
    authorizeRoles("admin", "engineer"),
    validateEntityIdParam("incidentId", "incident ID"),
    getIncidentActivityLogsHandler
);

router.get(
    "/service/:serviceId",
    authorizeRoles("admin", "engineer"),
    validateEntityIdParam("serviceId", "service ID"),
    getServiceActivityLogsHandler
);

router.get(
    "/user/:userId",
    authorizeRoles("admin"),
    validateEntityIdParam("userId", "user ID"),
    getUserActivityLogsHandler
);

router.get(
    "/:id",
    authorizeRoles("admin", "engineer"),
    validateEntityIdParam("id", "activity log ID"),
    getActivityLogByIdHandler
);

export default router;
