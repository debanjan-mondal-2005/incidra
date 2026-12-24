import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import Modal from "../common/Modal";
import { INCIDENT_PRIORITIES, INCIDENT_SEVERITIES } from "../../utils/constants";

const ALLOWED_TRANSITIONS = {
  open: ["open", "acknowledged", "investigating", "resolved"],
  acknowledged: ["acknowledged", "investigating", "resolved", "closed"],
  investigating: ["investigating", "resolved", "closed"],
  resolved: ["resolved", "closed", "investigating"],
  closed: ["closed"]
};

const IncidentFormModal = ({
  isOpen,
  onClose,
  onSubmit,
  initialIncident,
  services,
  engineers,
  isAdmin
}) => {
  const isEditing = Boolean(initialIncident);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    service: "",
    severity: "medium",
    priority: "P3",
    status: "open",
    assignedTo: ""
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    if (initialIncident) {
      setFormData({
        title: initialIncident.title || "",
        description: initialIncident.description || "",
        service: initialIncident.service?._id || initialIncident.service || "",
        severity: initialIncident.severity || "medium",
        priority: initialIncident.priority || "P3",
        status: initialIncident.status || "open",
        assignedTo: initialIncident.assignedTo?._id || initialIncident.assignedTo || ""
      });
    } else {
      const firstActiveService = services.find((svc) => svc.status !== "inactive");
      setFormData({
        title: "",
        description: "",
        service: firstActiveService?._id || "",
        severity: "medium",
        priority: "P3",
        status: "open",
        assignedTo: ""
      });
    }
    setFieldErrors({});
    setApiError("");
  }, [isOpen, initialIncident, services]);

  const activeServices = useMemo(
    () => services.filter((svc) => svc.status !== "inactive"),
    [services]
  );

  const availableStatuses = useMemo(() => {
    if (!initialIncident) {
      return ["open"];
    }
    return ALLOWED_TRANSITIONS[initialIncident.status] || [initialIncident.status];
  }, [initialIncident]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }
    if (apiError) {
      setApiError("");
    }
  };

  const validate = () => {
    const errors = {};
    if (formData.title.trim().length < 3 || formData.title.trim().length > 150) {
      errors.title = "Title must be between 3 and 150 characters.";
    }
    if (formData.description.trim().length < 5 || formData.description.trim().length > 2000) {
      errors.description = "Description must be between 5 and 2000 characters.";
    }
    if (!formData.service) {
      errors.service = "Please select an associated service.";
    }
    return errors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);
    setApiError("");

    try {
      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        service: formData.service,
        severity: formData.severity,
        priority: formData.priority
      };

      if (isEditing) {
        payload.status = formData.status;
      }

      if (isAdmin) {
        payload.assignedTo = formData.assignedTo || null;
      }

      await onSubmit(payload);
      onClose();
    } catch (error) {
      setApiError(error.message || "Failed to save incident.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {isEditing ? "Update Incident" : "Report New Incident"}
            </h2>
            <p className="text-xs text-slate-500">
              {isEditing
                ? "Modify incident details, severity, priority, or status."
                : "Provide details for the operational issue."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {apiError && (
          <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{apiError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Title</label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g. Payment gateway 502 spike"
              className="saas-input"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.title}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe symptoms, impact, and initial observations..."
              className="saas-input"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.description}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Service</label>
              <select
                name="service"
                value={formData.service}
                onChange={handleChange}
                className="saas-input"
              >
                <option value="">
                  {activeServices.length === 0 ? "No active services available" : "Select service"}
                </option>
                {activeServices.map((svc) => (
                  <option key={svc._id} value={svc._id}>
                    {svc.name}
                  </option>
                ))}
              </select>
              {activeServices.length === 0 && !fieldErrors.service && (
                <p className="mt-1 text-xs text-amber-600">
                  {isAdmin
                    ? "Create an active service in Service Management first."
                    : "No active services found. Ask an admin to create one."}
                </p>
              )}
              {fieldErrors.service && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.service}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Severity</label>
              <select
                name="severity"
                value={formData.severity}
                onChange={handleChange}
                className="saas-input capitalize"
              >
                {INCIDENT_SEVERITIES.map((severity) => (
                  <option key={severity} value={severity}>
                    {severity}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Priority</label>
              <select
                name="priority"
                value={formData.priority}
                onChange={handleChange}
                className="saas-input"
              >
                {INCIDENT_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </div>

            {isEditing && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Status</label>
                <select
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                  className="saas-input capitalize"
                >
                  {availableStatuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {isAdmin && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Assign Engineer
              </label>
              <select
                name="assignedTo"
                value={formData.assignedTo}
                onChange={handleChange}
                className="saas-input"
              >
                <option value="">Unassigned</option>
                {engineers.map((eng) => (
                  <option key={eng.engineerId} value={eng.engineerId}>
                    {eng.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} className="saas-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="saas-btn-primary">
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{isEditing ? "Save Changes" : "Report Incident"}</span>
              )}
            </button>
          </div>
        </form>
    </Modal>
  );
};

export default IncidentFormModal;
