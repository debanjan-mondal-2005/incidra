import {
    createService,
    deleteService,
    getServiceById,
    listServices,
    updateService
} from "../services/serviceService.js";

export const createServiceHandler = async (req, res) => {
    const service = await createService(req.body, req.user._id);

    res.status(201).json({
        success: true,
        message: "Service created successfully",
        data: { service }
    });
};

export const listServicesHandler = async (req, res) => {
    const result = await listServices(req.query);

    res.status(200).json({
        success: true,
        data: result
    });
};

export const getServiceByIdHandler = async (req, res) => {
    const service = await getServiceById(req.params.id);

    res.status(200).json({
        success: true,
        data: { service }
    });
};

export const updateServiceHandler = async (req, res) => {
    const service = await updateService(req.params.id, req.body, req.user._id);

    res.status(200).json({
        success: true,
        message: "Service updated successfully",
        data: { service }
    });
};

export const deleteServiceHandler = async (req, res) => {
    await deleteService(req.params.id, req.user._id);

    res.status(200).json({
        success: true,
        message: "Service deleted successfully"
    });
};
