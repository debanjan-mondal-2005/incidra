import ActivityLog from "../models/ActivityLog.js";
import Incident from "../models/Incident.js";
import Service from "../models/Service.js";
import User from "../models/User.js";

const INCIDENT_STATUSES = ["open", "acknowledged", "investigating", "resolved", "closed"];
const INCIDENT_SEVERITIES = ["critical", "high", "medium", "low"];
const INCIDENT_PRIORITIES = ["P1", "P2", "P3", "P4"];

const buildCountMap = (keys, entries = []) => {
    const result = {};
    for (const key of keys) {
        result[key] = 0;
    }
    for (const entry of entries) {
        if (entry._id && Object.hasOwn(result, entry._id)) {
            result[entry._id] = entry.count;
        }
    }
    return result;
};

const formatIncidentSummary = (incident) => ({
    id: incident._id.toString(),
    title: incident.title,
    status: incident.status,
    severity: incident.severity,
    priority: incident.priority,
    service: incident.service
        ? {
            id: incident.service._id?.toString() || incident.service.toString(),
            name: incident.service.name || null,
            status: incident.service.status || null
        }
        : null,
    createdAt: incident.createdAt,
    resolvedAt: incident.resolvedAt
});

export const getDashboardStats = async (currentUser, query = {}) => {
    const recentLimit = Number(query.recentLimit ?? 5);
    const isAdmin = currentUser.role === "admin";

    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const incidentMatch = isAdmin
        ? {}
        : {
            $or: [
                { assignedTo: currentUser._id },
                { reportedBy: currentUser._id }
            ]
        };

    const activityFilter = isAdmin
        ? {}
        : { entityType: { $in: ["Incident", "Service"] } };

    const incidentPipeline = [];
    if (!isAdmin) {
        incidentPipeline.push({ $match: incidentMatch });
    }
    incidentPipeline.push({
        $facet: {
            summary: [
                {
                    $group: {
                        _id: null,
                        totalIncidents: { $sum: 1 },
                        openIncidents: { $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] } },
                        acknowledgedIncidents: { $sum: { $cond: [{ $eq: ["$status", "acknowledged"] }, 1, 0] } },
                        investigatingIncidents: { $sum: { $cond: [{ $eq: ["$status", "investigating"] }, 1, 0] } },
                        resolvedIncidents: { $sum: { $cond: [{ $eq: ["$status", "resolved"] }, 1, 0] } },
                        closedIncidents: { $sum: { $cond: [{ $eq: ["$status", "closed"] }, 1, 0] } },
                        criticalIncidents: { $sum: { $cond: [{ $eq: ["$severity", "critical"] }, 1, 0] } },
                        highSeverityIncidents: { $sum: { $cond: [{ $eq: ["$severity", "high"] }, 1, 0] } },
                        mediumSeverityIncidents: { $sum: { $cond: [{ $eq: ["$severity", "medium"] }, 1, 0] } },
                        lowSeverityIncidents: { $sum: { $cond: [{ $eq: ["$severity", "low"] }, 1, 0] } },
                        createdLast7Days: { $sum: { $cond: [{ $gte: ["$createdAt", sevenDaysAgo] }, 1, 0] } },
                        createdLast30Days: { $sum: { $cond: [{ $gte: ["$createdAt", thirtyDaysAgo] }, 1, 0] } }
                    }
                }
            ],
            byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
            bySeverity: [{ $group: { _id: "$severity", count: { $sum: 1 } } }],
            byPriority: [{ $group: { _id: "$priority", count: { $sum: 1 } } }],
            byService: [
                { $group: { _id: "$service", incidentCount: { $sum: 1 } } },
                { $sort: { incidentCount: -1 } }
            ],
            byEngineer: [
                { $match: { assignedTo: { $ne: null } } },
                {
                    $group: {
                        _id: "$assignedTo",
                        totalAssigned: { $sum: 1 },
                        openAssigned: { $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] } },
                        resolvedCount: { $sum: { $cond: [{ $eq: ["$status", "resolved"] }, 1, 0] } }
                    }
                }
            ]
        }
    });

    const [
        incidentAggResult,
        recentlyCreatedDocs,
        recentlyResolvedDocs,
        services,
        totalRegisteredUsers,
        engineers,
        recentActivityDocs
    ] = await Promise.all([
        Incident.aggregate(incidentPipeline),
        Incident.find(incidentMatch)
            .populate("service", "name status")
            .sort({ createdAt: -1 })
            .limit(recentLimit),
        Incident.find({ ...incidentMatch, resolvedAt: { $ne: null } })
            .populate("service", "name status")
            .sort({ resolvedAt: -1 })
            .limit(recentLimit),
        Service.find({}, "name status"),
        isAdmin ? User.countDocuments() : Promise.resolve(null),
        isAdmin
            ? User.find({ role: "engineer" }, "name")
            : Promise.resolve([{ _id: currentUser._id, name: currentUser.name }]),
        ActivityLog.find(activityFilter)
            .populate("user", "name")
            .sort({ createdAt: -1 })
            .limit(recentLimit)
    ]);

    const facet = incidentAggResult[0] || {};
    const summary = (facet.summary && facet.summary[0]) || {};

    const totalServices = services.length;
    const activeServices = services.filter((service) => service.status === "active").length;

    const serviceCountLookup = new Map(
        (facet.byService || []).map((item) => [item._id?.toString(), item.incidentCount])
    );

    const serviceWiseIncidentCounts = services
        .map((service) => ({
            serviceId: service._id.toString(),
            name: service.name,
            status: service.status,
            incidentCount: serviceCountLookup.get(service._id.toString()) || 0
        }))
        .sort((a, b) => b.incidentCount - a.incidentCount);

    const topServicesByIncidents = serviceWiseIncidentCounts
        .filter((service) => service.incidentCount > 0)
        .slice(0, 5);

    const engineerStatsLookup = new Map(
        (facet.byEngineer || []).map((item) => [item._id?.toString(), item])
    );

    const engineerBreakdown = engineers.map((engineer) => {
        const engineerId = engineer._id.toString();
        const stats = engineerStatsLookup.get(engineerId) || {};
        return {
            engineerId,
            name: engineer.name,
            totalAssigned: stats.totalAssigned || 0,
            openAssigned: stats.openAssigned || 0,
            resolvedCount: stats.resolvedCount || 0
        };
    });

    const recentActivity = recentActivityDocs.map((log) => ({
        id: log._id.toString(),
        userName: log.user?.name || "Unknown User",
        action: log.action,
        entityType: log.entityType,
        description: log.description,
        timestamp: log.createdAt
    }));

    return {
        overview: {
            totalIncidents: summary.totalIncidents || 0,
            openIncidents: summary.openIncidents || 0,
            acknowledgedIncidents: summary.acknowledgedIncidents || 0,
            investigatingIncidents: summary.investigatingIncidents || 0,
            resolvedIncidents: summary.resolvedIncidents || 0,
            closedIncidents: summary.closedIncidents || 0,
            totalActiveServices: activeServices,
            totalRegisteredUsers,
            totalEngineers: isAdmin ? engineers.length : null,
            criticalIncidents: summary.criticalIncidents || 0,
            highSeverityIncidents: summary.highSeverityIncidents || 0,
            mediumSeverityIncidents: summary.mediumSeverityIncidents || 0,
            lowSeverityIncidents: summary.lowSeverityIncidents || 0
        },
        incidentAnalytics: {
            byStatus: buildCountMap(INCIDENT_STATUSES, facet.byStatus),
            bySeverity: buildCountMap(INCIDENT_SEVERITIES, facet.bySeverity),
            byPriority: buildCountMap(INCIDENT_PRIORITIES, facet.byPriority),
            createdLast7Days: summary.createdLast7Days || 0,
            createdLast30Days: summary.createdLast30Days || 0,
            recentlyCreatedIncidents: recentlyCreatedDocs.map(formatIncidentSummary),
            recentlyResolvedIncidents: recentlyResolvedDocs.map(formatIncidentSummary)
        },
        serviceStatistics: {
            totalServices,
            activeServices,
            serviceWiseIncidentCounts,
            topServicesByIncidents
        },
        engineerStatistics: {
            totalEngineers: isAdmin ? engineers.length : null,
            engineers: engineerBreakdown
        },
        recentActivity
    };
};
