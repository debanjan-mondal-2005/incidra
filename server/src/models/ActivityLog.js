import mongoose from "mongoose";

const removeInternalFields = (_document, returnedObject) => {
    delete returnedObject.__v;
    return returnedObject;
};

const activityLogSchema = new mongoose.Schema(
    {
        incident: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Incident",
            required: true
        },

        actor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        action: {
            type: String,
            enum: {
                values: [
                    "incident_created",
                    "incident_updated",
                    "incident_assigned",
                    "status_changed",
                    "incident_deleted"
                ],
                message: "Unsupported activity action"
            },
            required: true
        },

        changes: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        },

        message: {
            type: String,
            required: true,
            trim: true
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

activityLogSchema.index({ incident: 1, createdAt: -1 });

const ActivityLog = mongoose.model("ActivityLog", activityLogSchema);

export default ActivityLog;
