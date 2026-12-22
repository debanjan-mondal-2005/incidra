import AppError from "../utils/appError.js";

export const notFoundHandler = (_req, _res, next) => {
    next(new AppError("Route not found", 404));
};

export const errorHandler = (err, _req, res, _next) => {
    if (err instanceof AppError) {
        return res.status(err.statusCode).json({
            success: false,
            message: err.message
        });
    }

    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON payload"
        });
    }

    if (err.name === "ValidationError") {
        const firstMessage = Object.values(err.errors || {})[0]?.message || "Validation failed";
        return res.status(400).json({
            success: false,
            message: firstMessage
        });
    }

    if (err.name === "CastError") {
        return res.status(400).json({
            success: false,
            message: "Invalid resource identifier"
        });
    }

    if (err.code === 11000) {
        const duplicateField = Object.keys(err.keyPattern || err.keyValue || {})[0];
        const message = duplicateField === "email"
            ? "An account with this email already exists"
            : duplicateField === "name"
                ? "A service with this name already exists"
                : "Duplicate resource already exists";

        return res.status(409).json({
            success: false,
            message
        });
    }

    if (err.name === "TokenExpiredError") {
        return res.status(401).json({
            success: false,
            message: "Authentication token has expired"
        });
    }

    if (err.name === "JsonWebTokenError") {
        return res.status(401).json({
            success: false,
            message: "Invalid authentication token"
        });
    }

    return res.status(500).json({
        success: false,
        message: "Internal server error"
    });
};
