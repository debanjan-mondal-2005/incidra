import { Router } from "express";
import {
    createServiceHandler,
    deleteServiceHandler,
    getServiceByIdHandler,
    listServicesHandler,
    updateServiceHandler
} from "../controllers/serviceController.js";
import { authenticate, authorizeRoles } from "../middleware/authMiddleware.js";
import {
    validateCreateService,
    validateListServicesQuery,
    validateServiceId,
    validateUpdateService
} from "../middleware/validateService.js";

const router = Router();

router.use(authenticate);

router.get("/", authorizeRoles("admin", "engineer"), validateListServicesQuery, listServicesHandler);
router.get("/:id", authorizeRoles("admin", "engineer"), validateServiceId, getServiceByIdHandler);
router.post("/", authorizeRoles("admin"), validateCreateService, createServiceHandler);
router.patch("/:id", authorizeRoles("admin"), validateServiceId, validateUpdateService, updateServiceHandler);
router.put("/:id", authorizeRoles("admin"), validateServiceId, validateUpdateService, updateServiceHandler);
router.delete("/:id", authorizeRoles("admin"), validateServiceId, deleteServiceHandler);

export default router;
