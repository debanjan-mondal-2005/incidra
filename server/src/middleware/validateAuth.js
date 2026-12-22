import AppError from "../utils/appError.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,72}$/;

const ensureObjectBody = (body) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new AppError("Request body must be a JSON object", 400);
    }
};

const validateEmailField = (email) => {
    if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
        throw new AppError("Please provide a valid email address", 400);
    }
};

export const validateRegister = (req, _res, next) => {
    ensureObjectBody(req.body);

    const { name, email, password, role } = req.body;

    if (role !== undefined && role !== "engineer") {
        throw new AppError("Cannot assign elevated or custom role during public registration", 403);
    }

    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80) {
        throw new AppError("Name must be between 2 and 80 characters", 400);
    }

    validateEmailField(email);

    if (typeof password !== "string" || !PASSWORD_COMPLEXITY_REGEX.test(password)) {
        throw new AppError(
            "Password must be 8 to 72 characters and include uppercase, lowercase, number, and special character",
            400
        );
    }

    next();
};

export const validateLogin = (req, _res, next) => {
    ensureObjectBody(req.body);

    const { email, password } = req.body;

    validateEmailField(email);

    if (typeof password !== "string" || password.length === 0) {
        throw new AppError("Password is required", 400);
    }

    next();
};
