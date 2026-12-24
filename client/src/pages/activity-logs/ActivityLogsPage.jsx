import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Trash2
} from "lucide-react";
import { TableSkeleton } from "../../components/common/Skeleton";
import StatusBadge from "../../components/common/StatusBadge";
import { useAuth } from "../../hooks/useAuth";
import { listActivityLogsRequest } from "../../services/activityLogService";
import { getDashboardStatsRequest } from "../../services/dashboardService";
import { formatDateTime } from "../../utils/badgeVariants";
import { ACTIVITY_ACTIONS, ACTIVITY_ENTITY_TYPES } from "../../utils/constants";

const getActionPresentation = (action, entityType) => {
  if (action?.includes("deleted")) {
    return { variant: "danger", icon: Trash2, iconBg: "bg-rose-50 text-rose-600" };
  }
  if (action === "incident_resolved" || action === "incident_closed") {
    return { variant: "success", icon: CheckCircle2, iconBg: "bg-emerald-50 text-emerald-600" };
  }
  if (action?.includes("severity") || action?.includes("priority")) {
    return { variant: "warning", icon: AlertTriangle, iconBg: "bg-amber-50 text-amber-600" };
  }
  if (entityType === "Service") {
    return { variant: "info", icon: Server, iconBg: "bg-blue-50 text-blue-600" };
  }
  if (entityType === "User") {
    return { variant: "neutral", icon: ShieldCheck, iconBg: "bg-slate-100 text-slate-700" };
  }
  return { variant: "info", icon: Activity, iconBg: "bg-indigo-50 text-indigo-600" };
};

const formatActionLabel = (action) => (action || "").replace(/_/g, " ");

const ActivityLogsPage = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [activityLogs, setActivityLogs] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1
  });
  const [engineers, setEngineers] = useState([]);

  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({
    search: "",
    action: "",
    entityType: "",
    user: "",
    startDate: "",
    endDate: "",
    sortOrder: "desc",
    page: 1
  });

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const allowedEntityTypes = useMemo(() => {
    if (isAdmin) {
      return ACTIVITY_ENTITY_TYPES;
    }
    return ACTIVITY_ENTITY_TYPES.filter((type) => type !== "User");
  }, [isAdmin]);

  const userFilterOptions = useMemo(() => {
    if (!isAdmin) {
      return [];
    }
    const options = [];
    if (user?._id) {
      options.push({ id: user._id, label: `${user.name} (${user.role})` });
    }
    for (const eng of engineers) {
      if (eng.engineerId !== user?._id) {
        options.push({ id: eng.engineerId, label: `${eng.name} (engineer)` });
      }
    }
    return options;
  }, [isAdmin, user, engineers]);

  useEffect(() => {
    if (!isAdmin) {
      return;
    }
    let isMounted = true;
    const loadEngineers = async () => {
      try {
        const data = await getDashboardStatsRequest();
        if (isMounted && data?.engineerStatistics?.engineers) {
          setEngineers(data.engineerStatistics.engineers);
        }
      } catch {
      }
    };
    loadEngineers();
    return () => {
      isMounted = false;
    };
  }, [isAdmin]);

  const fetchActivityLogs = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const params = {
        page: filters.page,
        limit: 10,
        sortOrder: filters.sortOrder
      };

      if (filters.search.trim()) {
        params.search = filters.search.trim();
      }
      if (filters.action) {
        params.action = filters.action;
      }
      if (filters.entityType) {
        params.entityType = filters.entityType;
      }
      if (isAdmin && filters.user) {
        params.user = filters.user;
      }
      if (filters.startDate) {
        params.startDate = new Date(`${filters.startDate}T00:00:00.000Z`).toISOString();
      }
      if (filters.endDate) {
        params.endDate = new Date(`${filters.endDate}T23:59:59.999Z`).toISOString();
      }

      const data = await listActivityLogsRequest(params);
      setActivityLogs(data.activityLogs || []);
      setPagination(data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message || "Failed to load activity logs.");
    } finally {
      setIsLoading(false);
    }
  }, [filters, isAdmin]);

  useEffect(() => {
    fetchActivityLogs();
  }, [fetchActivityLogs]);

  const handleFilterChange = (event) => {
    const { name, value } = event.target;
    setFilters((prev) => ({ ...prev, [name]: value, page: 1 }));
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    setFilters((prev) => ({ ...prev, search: searchInput.trim(), page: 1 }));
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setFilters({
      search: "",
      action: "",
      entityType: "",
      user: "",
      startDate: "",
      endDate: "",
      sortOrder: "desc",
      page: 1
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Activity Logs</h2>
          <p className="text-sm text-slate-500">
            {isAdmin
              ? "Complete audit trail of user, service, and incident operations."
              : "Audit trail of incident and service activities."}
          </p>
        </div>

        <button type="button" onClick={fetchActivityLogs} className="saas-btn-secondary">
          <RefreshCw className="h-4 w-4" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="saas-card space-y-3 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search activity descriptions..."
                className="saas-input pl-9"
              />
            </div>
            <button type="submit" className="saas-btn-secondary">
              Search
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <select
              name="sortOrder"
              value={filters.sortOrder}
              onChange={handleFilterChange}
              className="saas-input w-full sm:w-36"
            >
              <option value="desc">Newest First</option>
              <option value="asc">Oldest First</option>
            </select>

            <button type="button" onClick={handleResetFilters} className="saas-btn-secondary">
              Reset
            </button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <select
            name="action"
            value={filters.action}
            onChange={handleFilterChange}
            className="saas-input capitalize"
          >
            <option value="">All Actions</option>
            {ACTIVITY_ACTIONS.map((action) => (
              <option key={action} value={action}>
                {formatActionLabel(action)}
              </option>
            ))}
          </select>

          <select
            name="entityType"
            value={filters.entityType}
            onChange={handleFilterChange}
            className="saas-input"
          >
            <option value="">All Entities</option>
            {allowedEntityTypes.map((entityType) => (
              <option key={entityType} value={entityType}>
                {entityType}
              </option>
            ))}
          </select>

          {isAdmin && (
            <select
              name="user"
              value={filters.user}
              onChange={handleFilterChange}
              className="saas-input"
            >
              <option value="">All Users</option>
              {userFilterOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}

          <input
            type="date"
            name="startDate"
            value={filters.startDate}
            onChange={handleFilterChange}
            aria-label="Start date"
            className="saas-input"
          />

          <input
            type="date"
            name="endDate"
            value={filters.endDate}
            onChange={handleFilterChange}
            aria-label="End date"
            className="saas-input"
          />
        </div>
      </div>

      <div className="saas-card overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={6} />
        ) : error ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 p-8 text-center">
            <AlertCircle className="h-8 w-8 text-rose-500" />
            <p className="text-sm font-medium text-slate-900">{error}</p>
            <button type="button" onClick={fetchActivityLogs} className="saas-btn-secondary">
              <RefreshCw className="h-4 w-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : activityLogs.length === 0 ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Activity className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">No activity logs found</p>
              <p className="mt-1 text-xs text-slate-500">
                Try adjusting your filters or date range.
              </p>
            </div>
            <button type="button" onClick={handleResetFilters} className="saas-btn-secondary">
              Reset Filters
            </button>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {activityLogs.map((log) => {
                const { variant, icon: Icon, iconBg } = getActionPresentation(
                  log.action,
                  log.entityType
                );

                return (
                  <li
                    key={log._id}
                    className="flex flex-col justify-between gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconBg}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {log.user?.name || "System"}
                          </span>
                          <StatusBadge label={formatActionLabel(log.action)} variant={variant} />
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {log.entityType}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">{log.description}</p>
                      </div>
                    </div>

                    <span className="shrink-0 text-xs text-slate-400 sm:text-right">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </li>
                );
              })}
            </ul>

            <div className="flex items-center justify-between border-t border-slate-200 bg-white px-5 py-3.5 text-xs text-slate-500">
              <span>
                Showing page <strong className="text-slate-900">{pagination.page}</strong> of{" "}
                <strong className="text-slate-900">{Math.max(1, pagination.totalPages)}</strong> (
                {pagination.total} total)
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}
                  className="saas-btn-secondary px-2.5 py-1.5 text-xs disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
                  className="saas-btn-secondary px-2.5 py-1.5 text-xs disabled:opacity-50"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ActivityLogsPage;
