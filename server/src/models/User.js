import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const removeSensitiveFields = (_document, returnedObject) => {
    delete returnedObject.passwordHash;
    delete returnedObject.__v;

    return returnedObject;
};

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "User name is required"],
            trim: true,
            minlength: [2, "Name must contain at least 2 characters"],
            maxlength: [80, "Name cannot exceed 80 characters"]
        },

        email: {
            type: String,
            required: [true, "Email address is required"],
            lowercase: true,
            trim: true,
            match: [
                /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                "Please provide a valid email address"
            ]
        },

        passwordHash: {
            type: String,
            required: [true, "Password hash is required"],
            select: false
        },

        role: {
            type: String,
            enum: {
                values: ["admin", "engineer"],
                message: "Unsupported user role"
            },
            default: "engineer",
            required: true
        },

        isActive: {
            type: Boolean,
            default: true
        },

        lastLoginAt: {
            type: Date,
            default: null
        }
    },

    {
        timestamps: true,

        collection: "users",

        toJSON: {
            transform: removeSensitiveFields
        },

        toObject: {
            transform: removeSensitiveFields
        }
    }
);

userSchema.index(
    { email: 1 },
    {
        unique: true,
        name: "uniq_users_email"
    }
);

userSchema.methods.comparePassword = async function (candidatePassword) {

    if (typeof candidatePassword !== "string" || !this.passwordHash) {
        return false;
    }

    return bcrypt.compare(candidatePassword, this.passwordHash);
};
const User = mongoose.model("User", userSchema);
export default User;