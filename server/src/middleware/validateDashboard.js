import AppError from "../utils/appError.js";

export const validateDashboardQuery = (req, _res, next) => {
    const { recentLimit } = req.query;

    if (recentLimit !== undefined) {
        const parsedLimit = Number(recentLimit);
        if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 20) {
            throw new AppError("recentLimit must be an integer between 1 and 20", 400);
        }
    }

    next();
};
