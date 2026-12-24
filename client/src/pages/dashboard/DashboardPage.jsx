import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  Activity,
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Server,
  Users
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import AnimatedNumber from "../../components/common/AnimatedNumber";
import { DashboardSkeleton } from "../../components/common/Skeleton";
import StatusBadge from "../../components/common/StatusBadge";
import { useAuth } from "../../hooks/useAuth";
import { getDashboardStatsRequest } from "../../services/dashboardService";
import {
  formatDateTime,
  getSeverityVariant,
  getStatusVariant
} from "../../utils/badgeVariants";
import { INCIDENT_PRIORITIES } from "../../utils/constants";

const SEVERITY_COLORS = {
  critical: "#e11d48",
  high: "#d97706",
  medium: "#2563eb",
  low: "#64748b"
};

const TOOLTIP_STYLE = {
  borderRadius: "12px",
  border: "1px solid #e2e8f0",
  boxShadow: "0 10px 15px -3px rgba(15, 23, 42, 0.08)",
  fontSize: "12px"
};

const formatActionLabel = (action) => (action || "").replace(/_/g, " ");

const DashboardPage = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchDashboardStats = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError("");

    try {
      const data = await getDashboardStatsRequest({ recentLimit: 5 });
      setStats(data);
    } catch (err) {
      setError(err.message || "Failed to load dashboard statistics.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardStats();
  }, [fetchDashboardStats]);

  const overview = stats?.overview;
  const analytics = stats?.incidentAnalytics;
  const serviceStats = stats?.serviceStatistics;
  const recentActivity = stats?.recentActivity || [];

  const summaryCards = useMemo(() => {
    if (!overview) {
      return [];
    }
    return [
      {
        title: "Total Incidents",
        value: overview.totalIncidents,
        icon: AlertTriangle,
        accent: "bg-blue-50 text-blue-600",
        bar: "bg-blue-600"
      },
      {
        title: "Open",
        value: overview.openIncidents,
        icon: AlertCircle,
        accent: "bg-rose-50 text-rose-600",
        bar: "bg-rose-500"
      },
      {
        title: "Investigating",
        value: overview.investigatingIncidents,
        icon: Search,
        accent: "bg-indigo-50 text-indigo-600",
        bar: "bg-indigo-500"
      },
      {
        title: "Resolved",
        value: overview.resolvedIncidents,
        icon: CheckCircle2,
        accent: "bg-emerald-50 text-emerald-600",
        bar: "bg-emerald-500"
      },
      {
        title: "Critical",
        value: overview.criticalIncidents,
        icon: AlertOctagon,
        accent: "bg-amber-50 text-amber-600",
        bar: "bg-amber-500"
      }
    ];
  }, [overview]);

  const statusChartData = useMemo(() => {
    const byStatus = analytics?.byStatus || {};
    return [
      { name: "Open", count: byStatus.open || 0 },
      { name: "Acknowledged", count: byStatus.acknowledged || 0 },
      { name: "Investigating", count: byStatus.investigating || 0 },
      { name: "Resolved", count: byStatus.resolved || 0 },
      { name: "Closed", count: byStatus.closed || 0 }
    ];
  }, [analytics]);

  const severityChartData = useMemo(() => {
    const bySeverity = analytics?.bySeverity || {};
    return [
      { name: "Critical", key: "critical", value: bySeverity.critical || 0 },
      { name: "High", key: "high", value: bySeverity.high || 0 },
      { name: "Medium", key: "medium", value: bySeverity.medium || 0 },
      { name: "Low", key: "low", value: bySeverity.low || 0 }
    ];
  }, [analytics]);

  const trendChartData = useMemo(() => {
    return [
      { period: "Last 7 Days", incidents: analytics?.createdLast7Days || 0 },
      { period: "Last 30 Days", incidents: analytics?.createdLast30Days || 0 }
    ];
  }, [analytics]);

  const hasSeverityData = severityChartData.some((item) => item.value > 0);
  const recentIncidents = analytics?.recentlyCreatedIncidents || [];
  const isAdmin = user?.role === "admin";

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <div className="saas-card flex flex-col items-center justify-center gap-4 p-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <AlertCircle className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">Unable to load dashboard</h2>
          <p className="mt-1 text-sm text-slate-500">{error}</p>
        </div>
        <button
          type="button"
          onClick={() => fetchDashboardStats()}
          className="saas-btn-primary"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Operations Overview
          </h2>
          <p className="text-sm text-slate-500">
            {isAdmin
              ? "System-wide incident metrics, service health, and team activity."
              : "Incident metrics assigned to or reported by you, plus service activity."}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-3 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 shadow-2xs sm:flex">
            <span className="flex items-center gap-1.5">
              <Server className="h-3.5 w-3.5 text-blue-600" />
              {serviceStats?.activeServices ?? 0}/{serviceStats?.totalServices ?? 0} Active Services
            </span>
            {isAdmin && overview?.totalEngineers !== null && (
              <>
                <span className="text-slate-300">|</span>
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-blue-600" />
                  {overview.totalEngineers} Engineers
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => fetchDashboardStats(true)}
            disabled={isRefreshing}
            className="saas-btn-secondary"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {summaryCards.map(({ title, value, icon: Icon, accent, bar }, index) => (
          <motion.div
            key={title}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: index * 0.04, ease: "easeOut" }}
            whileHover={{ y: -2 }}
            className="saas-card relative overflow-hidden p-5 hover:shadow-md"
          >
            <div className={`absolute inset-x-0 top-0 h-1 ${bar}`} />
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {title}
              </p>
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${accent}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              <AnimatedNumber value={value} />
            </p>
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.15, ease: "easeOut" }}
        className="grid gap-6 lg:grid-cols-3"
      >
        <div className="saas-card p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Incident Status Distribution
              </h3>
              <p className="text-xs text-slate-500">Current breakdown across lifecycle stages</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" fill="#2563eb" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="saas-card p-6">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Incident Severity Distribution
            </h3>
            <p className="text-xs text-slate-500">Proportion by impact level</p>
          </div>
          {hasSeverityData ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={severityChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={50}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {severityChartData.map((entry) => (
                      <Cell key={entry.key} fill={SEVERITY_COLORS[entry.key]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 text-center">
              <p className="text-sm font-medium text-slate-600">No severity data yet</p>
              <p className="mt-1 text-xs text-slate-400">
                Incidents will appear here once reported.
              </p>
            </div>
          )}
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.22, ease: "easeOut" }}
        className="grid gap-6 lg:grid-cols-3"
      >
        <div className="saas-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Incidents Trend</h3>
              <p className="text-xs text-slate-500">Created over the last 7 and 30 days</p>
            </div>
            <Clock className="h-4 w-4 text-blue-600" />
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="incidents" fill="#3b82f6" radius={[8, 8, 0, 0]} barSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2 border-t border-slate-100 pt-4">
            {INCIDENT_PRIORITIES.map((priority) => (
              <div key={priority} className="rounded-lg bg-slate-50 px-2.5 py-2 text-center">
                <p className="text-[11px] font-semibold text-slate-500">{priority}</p>
                <p className="text-sm font-bold text-slate-900">
                  {analytics?.byPriority?.[priority] ?? 0}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="saas-card p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Recent Incidents</h3>
              <p className="text-xs text-slate-500">Latest reported incidents</p>
            </div>
            <Link
              to="/incidents"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentIncidents.length === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 text-center">
              <p className="text-sm font-medium text-slate-600">No recent incidents</p>
              <p className="mt-1 text-xs text-slate-400">
                Reported incidents will appear in this table.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-4">Title</th>
                    <th className="pb-3 pr-4">Service</th>
                    <th className="pb-3 pr-4">Severity</th>
                    <th className="pb-3 pr-4">Priority</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentIncidents.map((incident) => (
                    <tr key={incident.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="py-3 pr-4 font-medium text-slate-900">{incident.title}</td>
                      <td className="py-3 pr-4 text-slate-600">
                        {incident.service?.name || "—"}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge
                          dot
                          label={incident.severity}
                          variant={getSeverityVariant(incident.severity)}
                        />
                      </td>
                      <td className="py-3 pr-4 font-semibold text-slate-700">
                        {incident.priority}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge
                          dot
                          label={incident.status}
                          variant={getStatusVariant(incident.status)}
                        />
                      </td>
                      <td className="py-3 text-right text-xs text-slate-500">
                        {formatDateTime(incident.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.28, ease: "easeOut" }}
        className="saas-card p-6"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">Recent Activity</h3>
          </div>
          <Link
            to="/activity-logs"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            <span>View audit log</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentActivity.length === 0 ? (
          <div className="flex h-28 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 text-center">
            <p className="text-sm font-medium text-slate-600">No recent activity</p>
            <p className="mt-1 text-xs text-slate-400">
              Actions across incidents and services will appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentActivity.map((item) => (
              <li
                key={item.id}
                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-slate-900">{item.userName}</span>
                    <StatusBadge label={formatActionLabel(item.action)} variant="info" />
                    <span className="text-xs font-medium text-slate-400">{item.entityType}</span>
                  </div>
                  <p className="mt-0.5 truncate text-sm text-slate-600">{item.description}</p>
                </div>
                <span className="shrink-0 text-xs text-slate-400">
                  {formatDateTime(item.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </motion.div>
    </div>
  );
};

export default DashboardPage;
