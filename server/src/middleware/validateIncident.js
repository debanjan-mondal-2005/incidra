import mongoose from "mongoose";
import AppError from "../utils/appError.js";

const ALLOWED_SEVERITIES = ["critical", "high", "medium", "low"];
const ALLOWED_PRIORITIES = ["P1", "P2", "P3", "P4"];
const ALLOWED_STATUSES = ["open", "acknowledged", "investigating", "resolved", "closed"];
const ALLOWED_SORT_FIELDS = ["createdAt", "updatedAt", "severity", "priority", "status", "resolvedAt"];
const ALLOWED_SORT_ORDERS = ["asc", "desc"];

const ensureObjectBody = (body) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new AppError("Request body must be a JSON object", 400);
    }
};

const validateObjectId = (value, label) => {
    if (typeof value !== "string" || !mongoose.Types.ObjectId.isValid(value)) {
        throw new AppError(`Invalid ${label}`, 400);
    }
};

const validateTitle = (title) => {
    if (typeof title !== "string" || title.trim().length < 3 || title.trim().length > 150) {
        throw new AppError("Incident title must be between 3 and 150 characters", 400);
    }
};

const validateDescription = (description) => {
    if (typeof description !== "string" || description.trim().length < 5 || description.trim().length > 2000) {
        throw new AppError("Incident description must be between 5 and 2000 characters", 400);
    }
};

const validateEnum = (value, allowedValues, fieldName) => {
    if (typeof value !== "string" || !allowedValues.includes(value)) {
        throw new AppError(
            `${fieldName} must be one of: ${allowedValues.join(", ")}`,
            400
        );
    }
};

export const validateIncidentId = (req, _res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        throw new AppError("Invalid incident ID", 400);
    }
    next();
};

export const validateCreateIncident = (req, _res, next) => {
    ensureObjectBody(req.body);

    const { title, description, service, severity, priority, assignedTo } = req.body;

    validateTitle(title);
    validateDescription(description);
    validateObjectId(service, "service ID");

    if (severity !== undefined) {
        validateEnum(severity, ALLOWED_SEVERITIES, "Severity");
    }

    if (priority !== undefined) {
        validateEnum(priority, ALLOWED_PRIORITIES, "Priority");
    }

    if (assignedTo !== undefined && assignedTo !== null) {
        validateObjectId(assignedTo, "assigned user ID");
    }

    next();
};

export const validateUpdateIncident = (req, _res, next) => {
    ensureObjectBody(req.body);

    const { title, description, service, severity, priority, status, assignedTo } = req.body;
    const hasUpdatableField =
        title !== undefined ||
        description !== undefined ||
        service !== undefined ||
        severity !== undefined ||
        priority !== undefined ||
        status !== undefined ||
        assignedTo !== undefined;

    if (!hasUpdatableField) {
        throw new AppError("At least one valid field must be provided for update", 400);
    }

    if (title !== undefined) {
        validateTitle(title);
    }

    if (description !== undefined) {
        validateDescription(description);
    }

    if (service !== undefined) {
        validateObjectId(service, "service ID");
    }

    if (severity !== undefined) {
        validateEnum(severity, ALLOWED_SEVERITIES, "Severity");
    }

    if (priority !== undefined) {
        validateEnum(priority, ALLOWED_PRIORITIES, "Priority");
    }

    if (status !== undefined) {
        validateEnum(status, ALLOWED_STATUSES, "Status");
    }

    if (assignedTo !== undefined && assignedTo !== null) {
        validateObjectId(assignedTo, "assigned user ID");
    }

    next();
};

export const validateAssignIncident = (req, _res, next) => {
    ensureObjectBody(req.body);
    validateObjectId(req.body.assignedTo, "assigned user ID");
    next();
};

export const validateListIncidentsQuery = (req, _res, next) => {
    const {
        page,
        limit,
        status,
        severity,
        priority,
        service,
        assignedTo,
        reportedBy,
        sortBy,
        sortOrder,
        search
    } = req.query;

    if (page !== undefined) {
        const parsedPage = Number(page);
        if (!Number.isInteger(parsedPage) || parsedPage < 1) {
            throw new AppError("Page must be a positive integer", 400);
        }
    }

    if (limit !== undefined) {
        const parsedLimit = Number(limit);
        if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
            throw new AppError("Limit must be an integer between 1 and 100", 400);
        }
    }

    if (status !== undefined) {
        validateEnum(status, ALLOWED_STATUSES, "Status");
    }

    if (severity !== undefined) {
        validateEnum(severity, ALLOWED_SEVERITIES, "Severity");
    }

    if (priority !== undefined) {
        validateEnum(priority, ALLOWED_PRIORITIES, "Priority");
    }

    if (service !== undefined) {
        validateObjectId(service, "service ID");
    }

    if (assignedTo !== undefined) {
        validateObjectId(assignedTo, "assigned user ID");
    }

    if (reportedBy !== undefined) {
        validateObjectId(reportedBy, "reporter ID");
    }

    if (sortBy !== undefined) {
        validateEnum(sortBy, ALLOWED_SORT_FIELDS, "sortBy");
    }

    if (sortOrder !== undefined) {
        validateEnum(sortOrder, ALLOWED_SORT_ORDERS, "sortOrder");
    }

    if (search !== undefined && typeof search !== "string") {
        throw new AppError("Search query must be a string", 400);
    }

    next();
};
