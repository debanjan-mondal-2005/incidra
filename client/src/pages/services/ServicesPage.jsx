import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Server,
  Trash2,
  User
} from "lucide-react";
import Modal from "../../components/common/Modal";
import { ServiceCardsSkeleton } from "../../components/common/Skeleton";
import StatusBadge from "../../components/common/StatusBadge";
import ServiceDetailModal from "../../components/services/ServiceDetailModal";
import ServiceFormModal from "../../components/services/ServiceFormModal";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { getDashboardStatsRequest } from "../../services/dashboardService";
import {
  createServiceRequest,
  deleteServiceRequest,
  listServicesRequest,
  updateServiceRequest
} from "../../services/serviceService";
import { formatDateTime, getStatusVariant } from "../../utils/badgeVariants";
import { SERVICE_STATUSES } from "../../utils/constants";

const ServicesPage = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === "admin";

  const [services, setServices] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 9,
    total: 0,
    totalPages: 1
  });
  const [serviceStats, setServiceStats] = useState({
    totalServices: 0,
    activeServices: 0,
    counts: {}
  });
  const [engineers, setEngineers] = useState([]);

  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    page: 1
  });

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [viewingService, setViewingService] = useState(null);
  const [confirmDeleteService, setConfirmDeleteService] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const ownerOptions = useMemo(() => {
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
  }, [user, engineers]);

  const fetchServiceMetrics = useCallback(async () => {
    try {
      const dashboardData = await getDashboardStatsRequest();
      const counts = {};
      for (const item of dashboardData?.serviceStatistics?.serviceWiseIncidentCounts || []) {
        counts[item.serviceId] = item.incidentCount;
      }
      setServiceStats({
        totalServices: dashboardData?.serviceStatistics?.totalServices ?? 0,
        activeServices: dashboardData?.serviceStatistics?.activeServices ?? 0,
        counts
      });
      if (isAdmin && dashboardData?.engineerStatistics?.engineers) {
        setEngineers(dashboardData.engineerStatistics.engineers);
      }
    } catch {
    }
  }, [isAdmin]);

  const fetchServices = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const params = {
        page: filters.page,
        limit: 9
      };
      if (filters.search.trim()) {
        params.search = filters.search.trim();
      }
      if (filters.status) {
        params.status = filters.status;
      }

      const data = await listServicesRequest(params);
      setServices(data.services || []);
      setPagination(data.pagination || { page: 1, limit: 9, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message || "Failed to load services.");
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  useEffect(() => {
    fetchServiceMetrics();
  }, [fetchServiceMetrics]);

  const totalAssociatedIncidents = useMemo(
    () => Object.values(serviceStats.counts).reduce((sum, count) => sum + count, 0),
    [serviceStats.counts]
  );

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    setFilters((prev) => ({ ...prev, search: searchInput.trim(), page: 1 }));
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setFilters({ search: "", status: "", page: 1 });
  };

  const handleFormSubmit = async (payload) => {
    if (editingService) {
      await updateServiceRequest(editingService._id, payload);
      showToast({ type: "success", message: "Service updated successfully." });
    } else {
      await createServiceRequest(payload);
      showToast({ type: "success", message: "Service created successfully." });
    }
    await Promise.all([fetchServices(), fetchServiceMetrics()]);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteService) {
      return;
    }
    setIsDeleting(true);
    setActionError("");
    try {
      await deleteServiceRequest(confirmDeleteService._id);
      showToast({ type: "success", message: "Service deleted." });
      setConfirmDeleteService(null);
      await Promise.all([fetchServices(), fetchServiceMetrics()]);
    } catch (err) {
      setActionError(err.message || "Failed to delete service.");
      showToast({ type: "error", message: err.message || "Failed to delete service." });
      setConfirmDeleteService(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Service Management
          </h2>
          <p className="text-sm text-slate-500">
            {isAdmin
              ? "Monitor, configure, and manage services across your platform."
              : "Browse monitored services, operational status, and incident counts."}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setEditingService(null);
              setIsFormOpen(true);
            }}
            className="saas-btn-primary"
          >
            <Plus className="h-4 w-4" />
            <span>Add Service</span>
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="saas-card flex items-center justify-between p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Services
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{serviceStats.totalServices}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Server className="h-5 w-5" />
          </div>
        </div>

        <div className="saas-card flex items-center justify-between p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Services
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{serviceStats.activeServices}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>

        <div className="saas-card flex items-center justify-between p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Linked Incidents
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{totalAssociatedIncidents}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
        </div>
      </div>

      <div className="saas-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search services by name or description..."
                className="saas-input pl-10"
              />
            </div>
            <button type="submit" className="saas-btn-secondary">
              Search
            </button>
          </form>

          <select
            value={filters.status}
            onChange={(event) =>
              setFilters((prev) => ({ ...prev, status: event.target.value, page: 1 }))
            }
            className="saas-input w-full capitalize sm:w-44"
          >
            <option value="">All Statuses</option>
            {SERVICE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>
      </div>

      {actionError && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError("")}
            className="text-xs font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {isLoading ? (
        <ServiceCardsSkeleton />
      ) : error ? (
        <div className="saas-card flex min-h-[300px] flex-col items-center justify-center gap-3 p-8 text-center">
          <AlertCircle className="h-8 w-8 text-rose-500" />
          <p className="text-sm font-medium text-slate-900">{error}</p>
          <button type="button" onClick={fetchServices} className="saas-btn-secondary">
            <RefreshCw className="h-4 w-4" />
            <span>Retry</span>
          </button>
        </div>
      ) : services.length === 0 ? (
        <div className="saas-card flex min-h-[300px] flex-col items-center justify-center gap-3 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <Server className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">No services found</p>
            <p className="mt-1 text-xs text-slate-500">
              Try adjusting your search or filter criteria.
            </p>
          </div>
          <button type="button" onClick={handleResetFilters} className="saas-btn-secondary">
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service, index) => {
              const count = serviceStats.counts[service._id] ?? 0;

              return (
                <motion.div
                  key={service._id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: index * 0.03, ease: "easeOut" }}
                  whileHover={{ y: -2 }}
                  className="saas-card flex flex-col justify-between p-5 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                        <Server className="h-5 w-5" />
                      </div>
                      <StatusBadge
                        dot
                        label={service.status}
                        variant={getStatusVariant(service.status)}
                      />
                    </div>

                    <h3 className="mt-4 truncate text-base font-semibold text-slate-900">
                      {service.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 min-h-10 text-sm text-slate-500">
                      {service.description || "No description provided."}
                    </p>
                  </div>

                  <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="flex items-center gap-1.5 truncate">
                        <User className="h-3.5 w-3.5 text-slate-400" />
                        <span className="truncate">{service.owner?.name || "—"}</span>
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                        {count} {count === 1 ? "incident" : "incidents"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">
                        Updated {formatDateTime(service.updatedAt)}
                      </span>

                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingService(service)}
                          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-blue-600"
                          title="View service details"
                        >
                          <Eye className="h-4 w-4" />
                        </button>

                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingService(service);
                                setIsFormOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-blue-600"
                              title="Edit service"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setConfirmDeleteService(service)}
                              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                              title="Delete service"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          <div className="saas-card flex items-center justify-between px-5 py-3.5 text-xs text-slate-500">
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
                className="saas-btn-secondary px-2.5 py-1.5 text-xs"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
                className="saas-btn-secondary px-2.5 py-1.5 text-xs"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}

      <ServiceFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingService(null);
        }}
        onSubmit={handleFormSubmit}
        initialService={editingService}
        ownerOptions={ownerOptions}
      />

      <ServiceDetailModal
        service={viewingService}
        incidentCount={viewingService ? serviceStats.counts[viewingService._id] ?? 0 : 0}
        onClose={() => setViewingService(null)}
      />

      <Modal
        isOpen={Boolean(confirmDeleteService)}
        onClose={() => !isDeleting && setConfirmDeleteService(null)}
        size="md"
      >
        {confirmDeleteService && (
          <>
            <h3 className="text-base font-semibold text-slate-900">Delete Service</h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete{" "}
              <strong className="text-slate-900">{confirmDeleteService.name}</strong>? Services
              with associated incidents cannot be deleted.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDeleteService(null)}
                className="saas-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-rose-700 active:scale-[0.98] disabled:opacity-60"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete</span>
                )}
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
};

export default ServicesPage;
