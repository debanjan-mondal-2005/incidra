export const APP_NAME = "INCIDRA";
export const APP_TAGLINE = "Incident Response & Resolution Platform";

export const INCIDENT_STATUSES = [
  "open",
  "acknowledged",
  "investigating",
  "resolved",
  "closed"
];

export const INCIDENT_SEVERITIES = ["critical", "high", "medium", "low"];
export const INCIDENT_PRIORITIES = ["P1", "P2", "P3", "P4"];
export const SERVICE_STATUSES = ["active", "degraded", "maintenance", "inactive"];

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
