import mongoose from "mongoose";
import { ACTIVITY_ACTIONS, ACTIVITY_ENTITY_TYPES } from "../models/ActivityLog.js";
import AppError from "../utils/appError.js";

const ALLOWED_SORT_ORDERS = ["asc", "desc"];

const validateDateString = (value, fieldName) => {
    if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
        throw new AppError(`Invalid ${fieldName} date format`, 400);
    }
};

export const validateEntityIdParam = (paramName, label = "ID") => {
    return (req, _res, next) => {
        if (!mongoose.Types.ObjectId.isValid(req.params[paramName])) {
            throw new AppError(`Invalid ${label}`, 400);
        }
        next();
    };
};

export const validateListActivityLogsQuery = (req, _res, next) => {
    const {
        page,
        limit,
        action,
        entityType,
        user,
        startDate,
        endDate,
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

    if (action !== undefined && !ACTIVITY_ACTIONS.includes(action)) {
        throw new AppError("Unsupported activity action filter", 400);
    }

    if (entityType !== undefined && !ACTIVITY_ENTITY_TYPES.includes(entityType)) {
        throw new AppError("Unsupported entityType filter", 400);
    }

    if (user !== undefined && !mongoose.Types.ObjectId.isValid(user)) {
        throw new AppError("Invalid user ID filter", 400);
    }

    if (startDate !== undefined) {
        validateDateString(startDate, "startDate");
    }

    if (endDate !== undefined) {
        validateDateString(endDate, "endDate");
    }

    if (startDate !== undefined && endDate !== undefined) {
        if (new Date(startDate) > new Date(endDate)) {
            throw new AppError("startDate cannot be later than endDate", 400);
        }
    }

    if (sortOrder !== undefined && !ALLOWED_SORT_ORDERS.includes(sortOrder)) {
        throw new AppError("sortOrder must be asc or desc", 400);
    }

    if (search !== undefined && typeof search !== "string") {
        throw new AppError("Search query must be a string", 400);
    }

    next();
};
