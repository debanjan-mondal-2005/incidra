import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Trash2
} from "lucide-react";
import { TableSkeleton } from "../../components/common/Skeleton";
import StatusBadge from "../../components/common/StatusBadge";
import IncidentDetailModal from "../../components/incidents/IncidentDetailModal";
import IncidentFormModal from "../../components/incidents/IncidentFormModal";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { getDashboardStatsRequest } from "../../services/dashboardService";
import {
  createIncidentRequest,
  deleteIncidentRequest,
  listIncidentsRequest,
  updateIncidentRequest
} from "../../services/incidentService";
import { listServicesRequest } from "../../services/serviceService";
import {
  formatDateTime,
  getSeverityVariant,
  getStatusVariant
} from "../../utils/badgeVariants";
import {
  INCIDENT_PRIORITIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES
} from "../../utils/constants";

const IncidentsPage = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAdmin = user?.role === "admin";

  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1
  });
  const [services, setServices] = useState([]);
  const [engineers, setEngineers] = useState([]);

  const [searchInput, setSearchInput] = useState(() => searchParams.get("search") || "");
  const [filters, setFilters] = useState({
    search: searchParams.get("search") || "",
    status: "",
    severity: "",
    priority: "",
    service: "",
    sortBy: "createdAt",
    sortOrder: "desc",
    page: 1
  });

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingIncident, setEditingIncident] = useState(null);
  const [viewingIncident, setViewingIncident] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    const urlSearch = searchParams.get("search") || "";
    setSearchInput(urlSearch);
    setFilters((prev) => (prev.search === urlSearch ? prev : { ...prev, search: urlSearch, page: 1 }));
  }, [searchParams]);

  const loadMetadata = useCallback(async () => {
    const requests = [listServicesRequest({ limit: 100 })];
    if (isAdmin) {
      requests.push(getDashboardStatsRequest());
    }

    const [servicesResult, dashboardResult] = await Promise.allSettled(requests);
    if (servicesResult.status === "fulfilled") {
      setServices(servicesResult.value?.services || []);
    }
    if (
      dashboardResult?.status === "fulfilled" &&
      dashboardResult.value?.engineerStatistics?.engineers
    ) {
      setEngineers(dashboardResult.value.engineerStatistics.engineers);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  const fetchIncidents = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const params = {
        page: filters.page,
        limit: 10,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder
      };
      if (filters.search.trim()) {
        params.search = filters.search.trim();
      }
      if (filters.status) {
        params.status = filters.status;
      }
      if (filters.severity) {
        params.severity = filters.severity;
      }
      if (filters.priority) {
        params.priority = filters.priority;
      }
      if (filters.service) {
        params.service = filters.service;
      }

      const data = await listIncidentsRequest(params);
      setIncidents(data.incidents || []);
      setPagination(data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message || "Failed to load incidents.");
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchIncidents();
  }, [fetchIncidents]);

  const handleFilterChange = (event) => {
    const { name, value } = event.target;
    setFilters((prev) => ({ ...prev, [name]: value, page: 1 }));
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = searchInput.trim();
    if (trimmed) {
      setSearchParams({ search: trimmed });
    } else {
      setSearchParams({});
    }
    setFilters((prev) => ({ ...prev, search: trimmed, page: 1 }));
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setSearchParams({});
    setFilters({
      search: "",
      status: "",
      severity: "",
      priority: "",
      service: "",
      sortBy: "createdAt",
      sortOrder: "desc",
      page: 1
    });
  };

  const handleFormSubmit = async (payload) => {
    if (editingIncident) {
      await updateIncidentRequest(editingIncident._id, payload);
      showToast({ type: "success", message: "Incident updated successfully." });
    } else {
      await createIncidentRequest(payload);
      showToast({ type: "success", message: "Incident reported successfully." });
    }
    await fetchIncidents();
  };

  const handleDelete = async (incidentId) => {
    setDeletingId(incidentId);
    setActionError("");
    try {
      await deleteIncidentRequest(incidentId);
      showToast({ type: "success", message: "Incident deleted." });
      await fetchIncidents();
    } catch (err) {
      setActionError(err.message || "Failed to delete incident.");
      showToast({ type: "error", message: err.message || "Failed to delete incident." });
    } finally {
      setDeletingId(null);
    }
  };

  const canModifyIncident = (incident) => {
    if (isAdmin) {
      return true;
    }
    const assigneeId = incident.assignedTo?._id || incident.assignedTo;
    return Boolean(user?._id && assigneeId === user._id);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Incident Management</h2>
          <p className="text-sm text-slate-500">
            Track, triage, assign, and resolve incidents across your services.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (services.length === 0) {
              loadMetadata();
            }
            setEditingIncident(null);
            setIsFormOpen(true);
          }}
          className="saas-btn-primary"
        >
          <Plus className="h-4 w-4" />
          <span>Report Incident</span>
        </button>
      </div>

      <div className="saas-card p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search incidents by title or description..."
                className="saas-input pl-9"
              />
            </div>
            <button type="submit" className="saas-btn-secondary">
              Search
            </button>
          </form>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-center">
            <select
              name="status"
              value={filters.status}
              onChange={handleFilterChange}
              className="saas-input w-full capitalize lg:w-36"
            >
              <option value="">All Statuses</option>
              {INCIDENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <select
              name="severity"
              value={filters.severity}
              onChange={handleFilterChange}
              className="saas-input w-full capitalize lg:w-36"
            >
              <option value="">All Severities</option>
              {INCIDENT_SEVERITIES.map((severity) => (
                <option key={severity} value={severity}>
                  {severity}
                </option>
              ))}
            </select>

            <select
              name="priority"
              value={filters.priority}
              onChange={handleFilterChange}
              className="saas-input w-full lg:w-32"
            >
              <option value="">All Priorities</option>
              {INCIDENT_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>

            <select
              name="service"
              value={filters.service}
              onChange={handleFilterChange}
              className="saas-input w-full lg:w-40"
            >
              <option value="">All Services</option>
              {services.map((svc) => (
                <option key={svc._id} value={svc._id}>
                  {svc.name}
                </option>
              ))}
            </select>

            <select
              name="sortBy"
              value={filters.sortBy}
              onChange={handleFilterChange}
              className="saas-input w-full lg:w-36"
            >
              <option value="createdAt">Sort: Created</option>
              <option value="priority">Sort: Priority</option>
              <option value="severity">Sort: Severity</option>
              <option value="status">Sort: Status</option>
              <option value="updatedAt">Sort: Updated</option>
            </select>

            <select
              name="sortOrder"
              value={filters.sortOrder}
              onChange={handleFilterChange}
              className="saas-input w-full lg:w-28"
            >
              <option value="desc">Newest</option>
              <option value="asc">Oldest</option>
            </select>
          </div>
        </div>
      </div>

      {actionError && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <div className="saas-card overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={6} />
        ) : error ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 p-8 text-center">
            <AlertCircle className="h-8 w-8 text-rose-500" />
            <p className="text-sm font-medium text-slate-900">{error}</p>
            <button type="button" onClick={fetchIncidents} className="saas-btn-secondary">
              <RefreshCw className="h-4 w-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : incidents.length === 0 ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">No incidents found</p>
              <p className="mt-1 text-xs text-slate-500">
                Try adjusting your filters or report a new incident.
              </p>
            </div>
            <button type="button" onClick={handleResetFilters} className="saas-btn-secondary">
              Reset Filters
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Title</th>
                    <th className="px-5 py-3.5">Service</th>
                    <th className="px-5 py-3.5">Severity</th>
                    <th className="px-5 py-3.5">Priority</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Assignee</th>
                    <th className="px-5 py-3.5">Created</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {incidents.map((incident) => (
                    <tr key={incident._id} className="hover:bg-slate-50/70">
                      <td className="max-w-xs truncate px-5 py-3.5 font-medium text-slate-900">
                        {incident.title}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {incident.service?.name || "—"}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge
                          dot
                          label={incident.severity}
                          variant={getSeverityVariant(incident.severity)}
                        />
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-700">
                        {incident.priority}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge
                          dot
                          label={incident.status}
                          variant={getStatusVariant(incident.status)}
                        />
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {incident.assignedTo?.name || "Unassigned"}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTime(incident.createdAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingIncident(incident)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                            title="View details"
                          >
                            <Eye className="h-4 w-4" />
                          </button>

                          {canModifyIncident(incident) && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingIncident(incident);
                                setIsFormOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                              title="Edit incident"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                          )}

                          {isAdmin && (
                            <button
                              type="button"
                              disabled={deletingId === incident._id}
                              onClick={() => handleDelete(incident._id)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                              title="Delete incident"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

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

      <IncidentFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingIncident(null);
        }}
        onSubmit={handleFormSubmit}
        initialIncident={editingIncident}
        services={services}
        engineers={engineers}
        isAdmin={isAdmin}
      />

      <IncidentDetailModal
        incident={viewingIncident}
        onClose={() => setViewingIncident(null)}
        onIncidentUpdated={(updated) => {
          setViewingIncident(updated);
          fetchIncidents();
        }}
        engineers={engineers}
        isAdmin={isAdmin}
      />
    </div>
  );
};

export default IncidentsPage;
