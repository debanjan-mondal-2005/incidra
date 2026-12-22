import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import AppError from "../utils/appError.js";
import { revokeToken } from "../utils/tokenBlacklist.js";
import { recordActivity } from "./activityLogService.js";

const BCRYPT_SALT_ROUNDS = 12;

const getJwtConfig = () => {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.trim().length === 0) {
        throw new Error("JWT_SECRET environment variable is not configured");
    }

    return {
        secret,
        expiresIn: process.env.JWT_EXPIRES_IN || "1h"
    };
};

export const generateAccessToken = (user) => {
    const { secret, expiresIn } = getJwtConfig();

    return jwt.sign(
        {
            sub: user._id.toString(),
            role: user.role
        },
        secret,
        { expiresIn }
    );
};

export const verifyAccessToken = (token) => {
    const { secret } = getJwtConfig();
    return jwt.verify(token, secret);
};

export const registerUser = async ({ name, email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
        throw new AppError("An account with this email already exists", 409);
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    const user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: "engineer"
    });

    const token = generateAccessToken(user);

    await recordActivity({
        user: user._id,
        action: "user_registered",
        entityType: "User",
        entityId: user._id,
        description: `User "${user.name}" registered with role ${user.role}`,
        metadata: { role: user.role }
    });

    return {
        user: user.toJSON(),
        token
    };
};

export const loginUser = async ({ email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");
    if (!user) {
        throw new AppError("Invalid email or password", 401);
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
        throw new AppError("Invalid email or password", 401);
    }

    if (!user.isActive) {
        throw new AppError("Account is deactivated. Please contact an administrator", 403);
    }

    user.lastLoginAt = new Date();
    await user.save();

    await recordActivity({
        user: user._id,
        action: "user_logged_in",
        entityType: "User",
        entityId: user._id,
        description: `User "${user.name}" logged in`,
        metadata: { role: user.role }
    });

    const token = generateAccessToken(user);

    return {
        user: user.toJSON(),
        token
    };
};

export const logoutUser = (token) => {
    const decoded = jwt.decode(token);
    const expiresAtMs = decoded && typeof decoded.exp === "number"
        ? decoded.exp * 1000
        : undefined;

    revokeToken(token, expiresAtMs);
};
