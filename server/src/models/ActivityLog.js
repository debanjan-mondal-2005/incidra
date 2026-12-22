import mongoose from "mongoose";

const removeInternalFields = (_document, returnedObject) => {
    delete returnedObject.__v;
    return returnedObject;
};

export const ACTIVITY_ACTIONS = [
    "user_registered",
    "user_logged_in",
    "service_created",
    "service_updated",
    "service_deleted",
    "incident_created",
    "incident_updated",
    "incident_assigned",
    "incident_reassigned",
    "incident_severity_changed",
    "incident_priority_changed",
    "incident_status_changed",
    "incident_resolved",
    "incident_closed",
    "incident_deleted"
];

export const ACTIVITY_ENTITY_TYPES = ["User", "Service", "Incident"];

const activityLogSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Actor user is required"]
        },

        action: {
            type: String,
            enum: {
                values: ACTIVITY_ACTIONS,
                message: "Unsupported activity action"
            },
            required: [true, "Activity action is required"],
            trim: true
        },

        entityType: {
            type: String,
            enum: {
                values: ACTIVITY_ENTITY_TYPES,
                message: "Unsupported entity type"
            },
            required: [true, "Entity type is required"]
        },

        entityId: {
            type: mongoose.Schema.Types.ObjectId,
            required: [true, "Entity ID is required"]
        },

        description: {
            type: String,
            required: [true, "Activity description is required"],
            trim: true,
            maxlength: [500, "Description cannot exceed 500 characters"]
        },

        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        }
    },
    {
        timestamps: true,
        collection: "activitylogs",
        toJSON: {
            transform: removeInternalFields
        },
        toObject: {
            transform: removeInternalFields
        }
    }
);

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ user: 1, createdAt: -1 });
activityLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
activityLogSchema.index({ action: 1, createdAt: -1 });

const ActivityLog = mongoose.model("ActivityLog", activityLogSchema);

export default ActivityLog;
