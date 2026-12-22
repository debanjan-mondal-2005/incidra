import Incident from "../models/Incident.js";
import Service from "../models/Service.js";
import User from "../models/User.js";
import AppError from "../utils/appError.js";
import { getEntityActivityLogs, recordActivity } from "./activityLogService.js";

const ALLOWED_STATUS_TRANSITIONS = {
    open: ["acknowledged", "investigating", "resolved"],
    acknowledged: ["investigating", "resolved", "closed"],
    investigating: ["resolved", "closed"],
    resolved: ["closed", "investigating"],
    closed: []
};

const POPULATE_FIELDS = [
    { path: "service", select: "name status" },
    { path: "reportedBy", select: "name email role" },
    { path: "assignedTo", select: "name email role" }
];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const ensureValidService = async (serviceId) => {
    const service = await Service.findById(serviceId);
    if (!service) {
        throw new AppError("Associated service not found", 404);
    }
    if (service.status === "inactive") {
        throw new AppError("Cannot associate an incident with an inactive service", 400);
    }
    return service;
};

const ensureValidAssignee = async (userId) => {
    const user = await User.findById(userId);
    if (!user) {
        throw new AppError("Assigned user not found", 404);
    }
    if (!user.isActive) {
        throw new AppError("Cannot assign incident to an inactive user", 400);
    }
    if (user.role !== "engineer") {
        throw new AppError("Incidents can only be assigned to engineers", 400);
    }
    return user;
};

export const createIncident = async (payload, currentUser) => {
    const { title, description, service, severity, priority, assignedTo } = payload;

    if (assignedTo !== undefined && assignedTo !== null && currentUser.role !== "admin") {
        throw new AppError("Only administrators can assign incidents during creation", 403);
    }

    await ensureValidService(service);

    if (assignedTo) {
        await ensureValidAssignee(assignedTo);
    }

    const incident = await Incident.create({
        title: title.trim(),
        description: description.trim(),
        service,
        severity: severity ?? "medium",
        priority: priority ?? "P3",
        status: "open",
        reportedBy: currentUser._id,
        assignedTo: assignedTo ?? null
    });

    await recordActivity({
        user: currentUser._id,
        action: "incident_created",
        entityType: "Incident",
        entityId: incident._id,
        description: `Incident "${incident.title}" created`,
        metadata: {
            service: incident.service,
            severity: incident.severity,
            priority: incident.priority,
            assignedTo: incident.assignedTo
        }
    });

    await incident.populate(POPULATE_FIELDS);
    return incident.toJSON();
};

export const listIncidents = async (query) => {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 10);
    const skip = (page - 1) * limit;

    const filter = {};

    if (query.status) {
        filter.status = query.status;
    }
    if (query.severity) {
        filter.severity = query.severity;
    }
    if (query.priority) {
        filter.priority = query.priority;
    }
    if (query.service) {
        filter.service = query.service;
    }
    if (query.assignedTo) {
        filter.assignedTo = query.assignedTo;
    }
    if (query.reportedBy) {
        filter.reportedBy = query.reportedBy;
    }

    if (query.search && query.search.trim().length > 0) {
        const searchRegex = new RegExp(escapeRegex(query.search.trim()), "i");
        filter.$or = [
            { title: searchRegex },
            { description: searchRegex }
        ];
    }

    const sortBy = query.sortBy ?? "createdAt";
    const sortDirection = query.sortOrder === "asc" ? 1 : -1;

    const [incidents, total] = await Promise.all([
        Incident.find(filter)
            .populate(POPULATE_FIELDS)
            .sort({ [sortBy]: sortDirection })
            .skip(skip)
            .limit(limit),
        Incident.countDocuments(filter)
    ]);

    return {
        incidents: incidents.map((incident) => incident.toJSON()),
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    };
};

export const getIncidentById = async (incidentId) => {
    const incident = await Incident.findById(incidentId).populate(POPULATE_FIELDS);
    if (!incident) {
        throw new AppError("Incident not found", 404);
    }

    return incident.toJSON();
};

export const getIncidentActivityLogs = async (incidentId) => {
    return getEntityActivityLogs("Incident", incidentId);
};

export const assignIncident = async (incidentId, assigneeId, currentUser) => {
    const incident = await Incident.findById(incidentId);
    if (!incident) {
        throw new AppError("Incident not found", 404);
    }

    if (incident.status === "closed") {
        throw new AppError("Cannot assign a closed incident", 400);
    }

    await ensureValidAssignee(assigneeId);

    const previousAssignee = incident.assignedTo ? incident.assignedTo.toString() : null;
    incident.assignedTo = assigneeId;
    await incident.save();

    await recordActivity({
        user: currentUser._id,
        action: previousAssignee ? "incident_reassigned" : "incident_assigned",
        entityType: "Incident",
        entityId: incident._id,
        description: previousAssignee
            ? `Incident "${incident.title}" reassigned to engineer`
            : `Incident "${incident.title}" assigned to engineer`,
        metadata: {
            from: previousAssignee,
            to: assigneeId
        }
    });

    await incident.populate(POPULATE_FIELDS);
    return incident.toJSON();
};

export const updateIncident = async (incidentId, updates, currentUser) => {
    const incident = await Incident.findById(incidentId);
    if (!incident) {
        throw new AppError("Incident not found", 404);
    }

    const isAdmin = currentUser.role === "admin";
    const isAssignedEngineer =
        incident.assignedTo &&
        incident.assignedTo.toString() === currentUser._id.toString();

    if (!isAdmin && !isAssignedEngineer) {
        throw new AppError("You are not authorized to modify this incident", 403);
    }

    if (!isAdmin && updates.assignedTo !== undefined) {
        throw new AppError("Only administrators can reassign incidents", 403);
    }

    const previousStatus = incident.status;
    const previousSeverity = incident.severity;
    const previousPriority = incident.priority;
    const previousAssignee = incident.assignedTo ? incident.assignedTo.toString() : null;
    const fieldChanges = {};

    if (updates.service !== undefined && updates.service !== incident.service.toString()) {
        await ensureValidService(updates.service);
        fieldChanges.service = { from: incident.service.toString(), to: updates.service };
        incident.service = updates.service;
    }

    if (updates.assignedTo !== undefined) {
        if (updates.assignedTo !== null) {
            await ensureValidAssignee(updates.assignedTo);
        }
        incident.assignedTo = updates.assignedTo;
    }

    if (updates.status !== undefined && updates.status !== previousStatus) {
        const allowedTargets = ALLOWED_STATUS_TRANSITIONS[previousStatus] || [];
        if (!allowedTargets.includes(updates.status)) {
            throw new AppError(
                `Invalid status transition from ${previousStatus} to ${updates.status}`,
                400
            );
        }

        incident.status = updates.status;

        if (updates.status === "resolved" || (updates.status === "closed" && !incident.resolvedAt)) {
            incident.resolvedAt = new Date();
        } else if (previousStatus === "resolved" && updates.status === "investigating") {
            incident.resolvedAt = null;
        }
    }

    if (updates.title !== undefined && updates.title.trim() !== incident.title) {
        fieldChanges.title = { from: incident.title, to: updates.title.trim() };
        incident.title = updates.title.trim();
    }

    if (updates.description !== undefined && updates.description.trim() !== incident.description) {
        fieldChanges.description = { from: incident.description, to: updates.description.trim() };
        incident.description = updates.description.trim();
    }

    if (updates.severity !== undefined && updates.severity !== previousSeverity) {
        incident.severity = updates.severity;
    }

    if (updates.priority !== undefined && updates.priority !== previousPriority) {
        incident.priority = updates.priority;
    }

    await incident.save();

    if (updates.status !== undefined && updates.status !== previousStatus) {
        const statusAction = updates.status === "resolved"
            ? "incident_resolved"
            : updates.status === "closed"
                ? "incident_closed"
                : "incident_status_changed";

        await recordActivity({
            user: currentUser._id,
            action: statusAction,
            entityType: "Incident",
            entityId: incident._id,
            description: `Incident "${incident.title}" status changed from ${previousStatus} to ${updates.status}`,
            metadata: { from: previousStatus, to: updates.status }
        });
    }

    if (updates.severity !== undefined && updates.severity !== previousSeverity) {
        await recordActivity({
            user: currentUser._id,
            action: "incident_severity_changed",
            entityType: "Incident",
            entityId: incident._id,
            description: `Incident "${incident.title}" severity changed from ${previousSeverity} to ${updates.severity}`,
            metadata: { from: previousSeverity, to: updates.severity }
        });
    }

    if (updates.priority !== undefined && updates.priority !== previousPriority) {
        await recordActivity({
            user: currentUser._id,
            action: "incident_priority_changed",
            entityType: "Incident",
            entityId: incident._id,
            description: `Incident "${incident.title}" priority changed from ${previousPriority} to ${updates.priority}`,
            metadata: { from: previousPriority, to: updates.priority }
        });
    }

    const currentAssignee = incident.assignedTo ? incident.assignedTo.toString() : null;
    if (updates.assignedTo !== undefined && currentAssignee !== previousAssignee) {
        await recordActivity({
            user: currentUser._id,
            action: previousAssignee ? "incident_reassigned" : "incident_assigned",
            entityType: "Incident",
            entityId: incident._id,
            description: currentAssignee
                ? `Incident "${incident.title}" assigned to engineer`
                : `Incident "${incident.title}" unassigned`,
            metadata: { from: previousAssignee, to: currentAssignee }
        });
    }

    if (Object.keys(fieldChanges).length > 0) {
        await recordActivity({
            user: currentUser._id,
            action: "incident_updated",
            entityType: "Incident",
            entityId: incident._id,
            description: `Incident "${incident.title}" details updated`,
            metadata: { changes: fieldChanges }
        });
    }

    await incident.populate(POPULATE_FIELDS);
    return incident.toJSON();
};

export const deleteIncident = async (incidentId, currentUser) => {
    const incident = await Incident.findById(incidentId);
    if (!incident) {
        throw new AppError("Incident not found", 404);
    }

    const title = incident.title;
    await incident.deleteOne();

    await recordActivity({
        user: currentUser._id,
        action: "incident_deleted",
        entityType: "Incident",
        entityId: incidentId,
        description: `Incident "${title}" deleted`,
        metadata: { title }
    });
};
