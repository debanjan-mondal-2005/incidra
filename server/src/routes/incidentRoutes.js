import { Router } from "express";
import {
    assignIncidentHandler,
    createIncidentHandler,
    deleteIncidentHandler,
    getIncidentActivityLogsHandler,
    getIncidentByIdHandler,
    listIncidentsHandler,
    updateIncidentHandler
} from "../controllers/incidentController.js";
import { authenticate, authorizeRoles } from "../middleware/authMiddleware.js";
import {
    validateAssignIncident,
    validateCreateIncident,
    validateIncidentId,
    validateListIncidentsQuery,
    validateUpdateIncident
} from "../middleware/validateIncident.js";

const router = Router();

router.use(authenticate);

router.get("/", authorizeRoles("admin", "engineer"), validateListIncidentsQuery, listIncidentsHandler);
router.get("/:id", authorizeRoles("admin", "engineer"), validateIncidentId, getIncidentByIdHandler);
router.get("/:id/activity", authorizeRoles("admin", "engineer"), validateIncidentId, getIncidentActivityLogsHandler);
router.post("/", authorizeRoles("admin", "engineer"), validateCreateIncident, createIncidentHandler);
router.patch("/:id/assign", authorizeRoles("admin"), validateIncidentId, validateAssignIncident, assignIncidentHandler);
router.patch("/:id", authorizeRoles("admin", "engineer"), validateIncidentId, validateUpdateIncident, updateIncidentHandler);
router.put("/:id", authorizeRoles("admin", "engineer"), validateIncidentId, validateUpdateIncident, updateIncidentHandler);
router.delete("/:id", authorizeRoles("admin"), validateIncidentId, deleteIncidentHandler);

export default router;
