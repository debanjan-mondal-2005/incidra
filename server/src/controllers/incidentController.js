import {
    assignIncident,
    createIncident,
    deleteIncident,
    getIncidentActivityLogs,
    getIncidentById,
    listIncidents,
    updateIncident
} from "../services/incidentService.js";

export const createIncidentHandler = async (req, res) => {
    const incident = await createIncident(req.body, req.user);

    res.status(201).json({
        success: true,
        message: "Incident created successfully",
        data: { incident }
    });
};

export const listIncidentsHandler = async (req, res) => {
    const result = await listIncidents(req.query);

    res.status(200).json({
        success: true,
        data: result
    });
};

export const getIncidentByIdHandler = async (req, res) => {
    const incident = await getIncidentById(req.params.id);

    res.status(200).json({
        success: true,
        data: { incident }
    });
};

export const getIncidentActivityLogsHandler = async (req, res) => {
    const activityLogs = await getIncidentActivityLogs(req.params.id);

    res.status(200).json({
        success: true,
        data: { activityLogs }
    });
};

export const assignIncidentHandler = async (req, res) => {
    const incident = await assignIncident(req.params.id, req.body.assignedTo, req.user);

    res.status(200).json({
        success: true,
        message: "Incident assigned successfully",
        data: { incident }
    });
};

export const updateIncidentHandler = async (req, res) => {
    const incident = await updateIncident(req.params.id, req.body, req.user);

    res.status(200).json({
        success: true,
        message: "Incident updated successfully",
        data: { incident }
    });
};

export const deleteIncidentHandler = async (req, res) => {
    await deleteIncident(req.params.id, req.user);

    res.status(200).json({
        success: true,
        message: "Incident deleted successfully"
    });
};
