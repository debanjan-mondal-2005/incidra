import mongoose from "mongoose";
import Service from "../models/Service.js";
import User from "../models/User.js";
import AppError from "../utils/appError.js";
import { recordActivity } from "./activityLogService.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const ensureValidOwner = async (ownerId) => {
    const ownerUser = await User.findById(ownerId);
    if (!ownerUser) {
        throw new AppError("Service owner not found", 404);
    }
    if (!ownerUser.isActive) {
        throw new AppError("Service owner account is inactive", 400);
    }
};

const ensureUniqueServiceName = async (name, excludeServiceId = null) => {
    const query = {
        name: new RegExp(`^${escapeRegex(name)}$`, "i")
    };

    if (excludeServiceId) {
        query._id = { $ne: excludeServiceId };
    }

    const existingService = await Service.findOne(query);
    if (existingService) {
        throw new AppError("A service with this name already exists", 409);
    }
};

export const createService = async ({ name, description, owner, status }, currentUserId) => {
    const trimmedName = name.trim();
    const resolvedOwner = owner || currentUserId;

    await ensureUniqueServiceName(trimmedName);
    await ensureValidOwner(resolvedOwner);

    const createdService = await Service.create({
        name: trimmedName,
        description: description !== undefined ? description.trim() : "",
        owner: resolvedOwner,
        status: status ?? "active"
    });

    await createdService.populate("owner", "name email role");

    await recordActivity({
        user: currentUserId,
        action: "service_created",
        entityType: "Service",
        entityId: createdService._id,
        description: `Service "${createdService.name}" created`,
        metadata: {
            status: createdService.status,
            owner: resolvedOwner
        }
    });

    return createdService.toJSON();
};

export const listServices = async ({ page = 1, limit = 10, status, owner, search }) => {
    const parsedPage = Number(page);
    const parsedLimit = Number(limit);
    const skip = (parsedPage - 1) * parsedLimit;

    const filter = {};

    if (status) {
        filter.status = status;
    }

    if (owner) {
        filter.owner = owner;
    }

    if (search && search.trim().length > 0) {
        const searchRegex = new RegExp(escapeRegex(search.trim()), "i");
        filter.$or = [
            { name: searchRegex },
            { description: searchRegex }
        ];
    }

    const [services, total] = await Promise.all([
        Service.find(filter)
            .populate("owner", "name email role")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(parsedLimit),
        Service.countDocuments(filter)
    ]);

    return {
        services: services.map((service) => service.toJSON()),
        pagination: {
            page: parsedPage,
            limit: parsedLimit,
            total,
            totalPages: Math.ceil(total / parsedLimit)
        }
    };
};

export const getServiceById = async (serviceId) => {
    const service = await Service.findById(serviceId).populate("owner", "name email role");
    if (!service) {
        throw new AppError("Service not found", 404);
    }

    return service.toJSON();
};

export const updateService = async (serviceId, updates, currentUserId) => {
    const service = await Service.findById(serviceId);
    if (!service) {
        throw new AppError("Service not found", 404);
    }

    const changes = {};

    if (updates.name !== undefined) {
        const trimmedName = updates.name.trim();
        await ensureUniqueServiceName(trimmedName, serviceId);
        if (trimmedName !== service.name) {
            changes.name = { from: service.name, to: trimmedName };
        }
        service.name = trimmedName;
    }

    if (updates.description !== undefined) {
        const trimmedDescription = updates.description.trim();
        if (trimmedDescription !== service.description) {
            changes.description = { from: service.description, to: trimmedDescription };
        }
        service.description = trimmedDescription;
    }

    if (updates.status !== undefined) {
        if (updates.status !== service.status) {
            changes.status = { from: service.status, to: updates.status };
        }
        service.status = updates.status;
    }

    if (updates.owner !== undefined) {
        await ensureValidOwner(updates.owner);
        const previousOwner = service.owner ? service.owner.toString() : null;
        if (updates.owner !== previousOwner) {
            changes.owner = { from: previousOwner, to: updates.owner };
        }
        service.owner = updates.owner;
    }

    await service.save();
    await service.populate("owner", "name email role");

    if (currentUserId) {
        await recordActivity({
            user: currentUserId,
            action: "service_updated",
            entityType: "Service",
            entityId: service._id,
            description: `Service "${service.name}" updated`,
            metadata: { changes }
        });
    }

    return service.toJSON();
};

export const deleteService = async (serviceId, currentUserId) => {
    const service = await Service.findById(serviceId);
    if (!service) {
        throw new AppError("Service not found", 404);
    }

    const IncidentModel = mongoose.models.Incident;
    if (IncidentModel) {
        const hasAssociatedIncidents = await IncidentModel.exists({
            $or: [{ service: serviceId }, { serviceId }]
        });
        if (hasAssociatedIncidents) {
            throw new AppError("Cannot delete a service that has associated incidents", 409);
        }
    }

    const serviceName = service.name;
    await service.deleteOne();

    if (currentUserId) {
        await recordActivity({
            user: currentUserId,
            action: "service_deleted",
            entityType: "Service",
            entityId: service._id,
            description: `Service "${serviceName}" deleted`,
            metadata: { name: serviceName }
        });
    }
};
