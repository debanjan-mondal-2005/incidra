import { useEffect, useState } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import Modal from "../common/Modal";
import { SERVICE_STATUSES } from "../../utils/constants";

const ServiceFormModal = ({
  isOpen,
  onClose,
  onSubmit,
  initialService,
  ownerOptions
}) => {
  const isEditing = Boolean(initialService);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    owner: "",
    status: "active"
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    if (initialService) {
      setFormData({
        name: initialService.name || "",
        description: initialService.description || "",
        owner: initialService.owner?._id || initialService.owner || "",
        status: initialService.status || "active"
      });
    } else {
      setFormData({
        name: "",
        description: "",
        owner: ownerOptions[0]?.id || "",
        status: "active"
      });
    }
    setFieldErrors({});
    setApiError("");
  }, [isOpen, initialService, ownerOptions]);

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
    const trimmedName = formData.name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      errors.name = "Service name must be between 2 and 100 characters.";
    }
    if (formData.description.trim().length > 500) {
      errors.description = "Description cannot exceed 500 characters.";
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
        name: formData.name.trim(),
        description: formData.description.trim(),
        status: formData.status
      };
      if (formData.owner) {
        payload.owner = formData.owner;
      }

      await onSubmit(payload);
      onClose();
    } catch (error) {
      setApiError(error.message || "Failed to save service.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {isEditing ? "Edit Service" : "Create Service"}
            </h2>
            <p className="text-xs text-slate-500">
              {isEditing
                ? "Update service metadata, owner, or operational status."
                : "Register a monitored service in INCIDRA."}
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
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Service Name
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. Payment Gateway"
              className="saas-input"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>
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
              placeholder="Brief overview of what this service handles..."
              className="saas-input"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.description}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Status</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="saas-input capitalize"
              >
                {SERVICE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Owner</label>
              <select
                name="owner"
                value={formData.owner}
                onChange={handleChange}
                className="saas-input"
              >
                {ownerOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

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
                <span>{isEditing ? "Save Changes" : "Create Service"}</span>
              )}
            </button>
          </div>
        </form>
    </Modal>
  );
};

export default ServiceFormModal;
