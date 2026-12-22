import {
    getActivityLogById,
    getEntityActivityLogs,
    getUserActivityLogs,
    listActivityLogs
} from "../services/activityLogService.js";

export const listActivityLogsHandler = async (req, res) => {
    const result = await listActivityLogs(req.query, req.user);

    res.status(200).json({
        success: true,
        data: result
    });
};

export const getActivityLogByIdHandler = async (req, res) => {
    const activityLog = await getActivityLogById(req.params.id, req.user);

    res.status(200).json({
        success: true,
        data: { activityLog }
    });
};

export const getIncidentActivityLogsHandler = async (req, res) => {
    const activityLogs = await getEntityActivityLogs("Incident", req.params.incidentId);

    res.status(200).json({
        success: true,
        data: { activityLogs }
    });
};

export const getServiceActivityLogsHandler = async (req, res) => {
    const activityLogs = await getEntityActivityLogs("Service", req.params.serviceId);

    res.status(200).json({
        success: true,
        data: { activityLogs }
    });
};

export const getUserActivityLogsHandler = async (req, res) => {
    const activityLogs = await getUserActivityLogs(req.params.userId);

    res.status(200).json({
        success: true,
        data: { activityLogs }
    });
};
