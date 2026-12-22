import User from "../models/User.js";
import AppError from "../utils/appError.js";
import { verifyAccessToken } from "../services/authService.js";
import { isTokenRevoked } from "../utils/tokenBlacklist.js";

const extractBearerToken = (authorizationHeader) => {
    if (typeof authorizationHeader !== "string") {
        return null;
    }

    const [scheme, token] = authorizationHeader.trim().split(/\s+/);
    if (scheme !== "Bearer" || !token) {
        return null;
    }

    return token;
};

export const authenticate = async (req, _res, next) => {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
        throw new AppError("Authentication required", 401);
    }

    if (isTokenRevoked(token)) {
        throw new AppError("Token has been revoked. Please log in again", 401);
    }

    let decoded;
    try {
        decoded = verifyAccessToken(token);
    } catch (error) {
        if (error.name === "TokenExpiredError") {
            throw new AppError("Authentication token has expired", 401);
        }
        if (error.name === "JsonWebTokenError") {
            throw new AppError("Invalid authentication token", 401);
        }
        throw error;
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
        throw new AppError("User associated with this token no longer exists", 401);
    }

    if (!user.isActive) {
        throw new AppError("Account is deactivated. Please contact an administrator", 403);
    }

    req.user = user;
    req.token = token;
    next();
};

export const authorizeRoles = (...allowedRoles) => {
    return (req, _res, next) => {
        if (!req.user) {
            throw new AppError("Authentication required", 401);
        }

        if (!allowedRoles.includes(req.user.role)) {
            throw new AppError("You do not have permission to perform this action", 403);
        }

        next();
    };
};
