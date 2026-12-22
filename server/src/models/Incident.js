import mongoose from "mongoose";

const removeInternalFields = (_document, returnedObject) => {
    delete returnedObject.__v;
    return returnedObject;
};

const incidentSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, "Incident title is required"],
            trim: true,
            minlength: [3, "Incident title must contain at least 3 characters"],
            maxlength: [150, "Incident title cannot exceed 150 characters"]
        },

        description: {
            type: String,
            required: [true, "Incident description is required"],
            trim: true,
            minlength: [5, "Incident description must contain at least 5 characters"],
            maxlength: [2000, "Incident description cannot exceed 2000 characters"]
        },

        service: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Service",
            required: [true, "Associated service is required"]
        },

        severity: {
            type: String,
            enum: {
                values: ["critical", "high", "medium", "low"],
                message: "Unsupported incident severity"
            },
            default: "medium",
            required: true
        },

        priority: {
            type: String,
            enum: {
                values: ["P1", "P2", "P3", "P4"],
                message: "Unsupported incident priority"
            },
            default: "P3",
            required: true
        },

        status: {
            type: String,
            enum: {
                values: ["open", "acknowledged", "investigating", "resolved", "closed"],
                message: "Unsupported incident status"
            },
            default: "open",
            required: true
        },

        reportedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Reporter is required"]
        },

        assignedTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        resolvedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true,
        collection: "incidents",
        toJSON: {
            transform: removeInternalFields
        },
        toObject: {
            transform: removeInternalFields
        }
    }
);

incidentSchema.index({ status: 1 });
incidentSchema.index({ severity: 1 });
incidentSchema.index({ priority: 1 });
incidentSchema.index({ service: 1 });
incidentSchema.index({ assignedTo: 1 });
incidentSchema.index({ reportedBy: 1 });
incidentSchema.index({ createdAt: -1 });

const Incident = mongoose.model("Incident", incidentSchema);

export default Incident;
