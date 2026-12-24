const STATUS_VARIANTS = {
  open: "danger",
  acknowledged: "warning",
  investigating: "info",
  resolved: "success",
  closed: "neutral",
  active: "success",
  degraded: "warning",
  maintenance: "info",
  inactive: "neutral"
};

const SEVERITY_VARIANTS = {
  critical: "danger",
  high: "warning",
  medium: "info",
  low: "neutral"
};

export const getStatusVariant = (status) => STATUS_VARIANTS[status] || "neutral";

export const getSeverityVariant = (severity) =>
  SEVERITY_VARIANTS[severity] || "neutral";

export const formatDateTime = (value) => {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
};
