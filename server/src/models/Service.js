import mongoose from "mongoose";

const removeInternalFields = (_document, returnedObject) => {
    delete returnedObject.__v;
    return returnedObject;
};

const serviceSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Service name is required"],
            trim: true,
            minlength: [2, "Service name must contain at least 2 characters"],
            maxlength: [100, "Service name cannot exceed 100 characters"]
        },

        description: {
            type: String,
            trim: true,
            maxlength: [500, "Description cannot exceed 500 characters"],
            default: ""
        },

        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Service owner is required"]
        },

        status: {
            type: String,
            enum: {
                values: ["active", "degraded", "maintenance", "inactive"],
                message: "Unsupported service status"
            },
            default: "active",
            required: true
        }
    },
    {
        timestamps: true,
        collection: "services",
        toJSON: {
            transform: removeInternalFields
        },
        toObject: {
            transform: removeInternalFields
        }
    }
);

serviceSchema.index(
    { name: 1 },
    {
        unique: true,
        name: "uniq_services_name",
        collation: { locale: "en", strength: 2 }
    }
);

serviceSchema.index({ status: 1 });
serviceSchema.index({ owner: 1 });

const Service = mongoose.model("Service", serviceSchema);

export default Service;
