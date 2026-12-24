const VARIANT_STYLES = {
  neutral: {
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400"
  },
  info: {
    badge: "bg-blue-50 text-blue-700 border-blue-200",
    dot: "bg-blue-500"
  },
  success: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500"
  },
  warning: {
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    dot: "bg-amber-500"
  },
  danger: {
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-500"
  }
};

const StatusBadge = ({ label, variant = "neutral", dot = false }) => {
  const styles = VARIANT_STYLES[variant] || VARIANT_STYLES.neutral;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${styles.badge}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />}
      <span>{label}</span>
    </span>
  );
};

export default StatusBadge;
