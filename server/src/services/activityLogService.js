import ActivityLog from "../models/ActivityLog.js";
import Incident from "../models/Incident.js";
import Service from "../models/Service.js";
import User from "../models/User.js";
import AppError from "../utils/appError.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const recordActivity = async ({
    user,
    action,
    entityType,
    entityId,
    description,
    metadata = {}
}) => {
    const log = await ActivityLog.create({
        user,
        action,
        entityType,
        entityId,
        description,
        metadata
    });

    return log;
};

export const listActivityLogs = async (query, currentUser) => {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 10);
    const skip = (page - 1) * limit;

    if (currentUser.role !== "admin" && query.entityType === "User") {
        throw new AppError("You do not have permission to view user activity logs", 403);
    }

    const filter = {};

    if (currentUser.role !== "admin") {
        filter.entityType = query.entityType || { $in: ["Incident", "Service"] };
    } else if (query.entityType) {
        filter.entityType = query.entityType;
    }

    if (query.action) {
        filter.action = query.action;
    }

    if (query.user) {
        filter.user = query.user;
    }

    if (query.startDate || query.endDate) {
        filter.createdAt = {};
        if (query.startDate) {
            filter.createdAt.$gte = new Date(query.startDate);
        }
        if (query.endDate) {
            filter.createdAt.$lte = new Date(query.endDate);
        }
    }

    if (query.search && query.search.trim().length > 0) {
        filter.description = new RegExp(escapeRegex(query.search.trim()), "i");
    }

    const sortDirection = query.sortOrder === "asc" ? 1 : -1;

    const [activityLogs, total] = await Promise.all([
        ActivityLog.find(filter)
            .populate("user", "name email role")
            .sort({ createdAt: sortDirection })
            .skip(skip)
            .limit(limit),
        ActivityLog.countDocuments(filter)
    ]);

    return {
        activityLogs: activityLogs.map((log) => log.toJSON()),
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    };
};

export const getActivityLogById = async (logId, currentUser) => {
    const log = await ActivityLog.findById(logId).populate("user", "name email role");
    if (!log) {
        throw new AppError("Activity log not found", 404);
    }

    if (currentUser.role !== "admin" && log.entityType === "User") {
        throw new AppError("You do not have permission to view this activity log", 403);
    }

    return log.toJSON();
};

export const getEntityActivityLogs = async (entityType, entityId) => {
    if (entityType === "Incident") {
        const incident = await Incident.findById(entityId);
        if (!incident) {
            throw new AppError("Incident not found", 404);
        }
    } else if (entityType === "Service") {
        const service = await Service.findById(entityId);
        if (!service) {
            throw new AppError("Service not found", 404);
        }
    }

    const logs = await ActivityLog.find({ entityType, entityId })
        .populate("user", "name email role")
        .sort({ createdAt: -1 });

    return logs.map((log) => log.toJSON());
};

export const getUserActivityLogs = async (userId) => {
    const user = await User.findById(userId);
    if (!user) {
        throw new AppError("User not found", 404);
    }

    const logs = await ActivityLog.find({ user: userId })
        .populate("user", "name email role")
        .sort({ createdAt: -1 });

    return logs.map((log) => log.toJSON());
};
