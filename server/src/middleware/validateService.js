import mongoose from "mongoose";
import AppError from "../utils/appError.js";

const ALLOWED_STATUSES = ["active", "degraded", "maintenance", "inactive"];

const ensureObjectBody = (body) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new AppError("Request body must be a JSON object", 400);
    }
};

const validateName = (name) => {
    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
        throw new AppError("Service name must be between 2 and 100 characters", 400);
    }
};

const validateDescription = (description) => {
    if (typeof description !== "string" || description.trim().length > 500) {
        throw new AppError("Description must be a string up to 500 characters", 400);
    }
};

const validateOwner = (owner) => {
    if (typeof owner !== "string" || !mongoose.Types.ObjectId.isValid(owner)) {
        throw new AppError("Invalid service owner ID", 400);
    }
};

const validateStatus = (status) => {
    if (typeof status !== "string" || !ALLOWED_STATUSES.includes(status)) {
        throw new AppError(
            `Status must be one of: ${ALLOWED_STATUSES.join(", ")}`,
            400
        );
    }
};

export const validateServiceId = (req, _res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        throw new AppError("Invalid service ID", 400);
    }
    next();
};

export const validateCreateService = (req, _res, next) => {
    ensureObjectBody(req.body);

    const { name, description, owner, status } = req.body;

    validateName(name);

    if (description !== undefined) {
        validateDescription(description);
    }

    if (owner !== undefined) {
        validateOwner(owner);
    }

    if (status !== undefined) {
        validateStatus(status);
    }

    next();
};

export const validateUpdateService = (req, _res, next) => {
    ensureObjectBody(req.body);

    const { name, description, owner, status } = req.body;
    const hasUpdatableField =
        name !== undefined ||
        description !== undefined ||
        owner !== undefined ||
        status !== undefined;

    if (!hasUpdatableField) {
        throw new AppError("At least one valid field must be provided for update", 400);
    }

    if (name !== undefined) {
        validateName(name);
    }

    if (description !== undefined) {
        validateDescription(description);
    }

    if (owner !== undefined) {
        validateOwner(owner);
    }

    if (status !== undefined) {
        validateStatus(status);
    }

    next();
};

export const validateListServicesQuery = (req, _res, next) => {
    const { page, limit, status, owner, search } = req.query;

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
        validateStatus(status);
    }

    if (owner !== undefined) {
        validateOwner(owner);
    }

    if (search !== undefined && typeof search !== "string") {
        throw new AppError("Search query must be a string", 400);
    }

    next();
};
