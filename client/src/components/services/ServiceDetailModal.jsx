import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, Server, X } from "lucide-react";
import Modal from "../common/Modal";
import StatusBadge from "../common/StatusBadge";
import { listIncidentsRequest } from "../../services/incidentService";
import {
  formatDateTime,
  getSeverityVariant,
  getStatusVariant
} from "../../utils/badgeVariants";

const ServiceDetailModal = ({ service, incidentCount, onClose }) => {
  const [relatedIncidents, setRelatedIncidents] = useState([]);
  const [isLoadingIncidents, setIsLoadingIncidents] = useState(false);
  const [incidentsError, setIncidentsError] = useState("");

  useEffect(() => {
    if (!service) {
      return;
    }

    let isMounted = true;
    const loadRelatedIncidents = async () => {
      setIsLoadingIncidents(true);
      setIncidentsError("");
      try {
        const data = await listIncidentsRequest({ service: service._id, limit: 10 });
        if (isMounted) {
          setRelatedIncidents(data.incidents || []);
        }
      } catch (error) {
        if (isMounted) {
          setIncidentsError(error.message || "Failed to load related incidents.");
        }
      } finally {
        if (isMounted) {
          setIsLoadingIncidents(false);
        }
      }
    };

    loadRelatedIncidents();

    return () => {
      isMounted = false;
    };
  }, [service]);

  return (
    <Modal isOpen={Boolean(service)} onClose={onClose} size="2xl">
      {service && (
        <>
          <div className="mb-5 flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-slate-900">{service.name}</h2>
                <StatusBadge label={service.status} variant={getStatusVariant(service.status)} />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Created {formatDateTime(service.createdAt)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close service details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Description
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {service.description || "No description provided."}
            </p>
          </div>

          <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-500">Owner</p>
              <p className="text-sm font-medium text-slate-900">
                {service.owner?.name || "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Incidents</p>
              <p className="text-sm font-semibold text-slate-900">{incidentCount}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Last Updated</p>
              <p className="text-sm font-medium text-slate-900">
                {formatDateTime(service.updatedAt)}
              </p>
            </div>
          </div>

          <div>
            <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <AlertTriangle className="h-4 w-4 text-blue-600" />
              <span>Related Incidents</span>
            </h3>

            {isLoadingIncidents ? (
              <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                <span>Loading related incidents...</span>
              </div>
            ) : incidentsError ? (
              <p className="text-sm text-rose-600">{incidentsError}</p>
            ) : relatedIncidents.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-sm text-slate-500">
                No incidents associated with this service.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {relatedIncidents.map((incident) => (
                  <li
                    key={incident._id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {incident.title}
                      </p>
                      <p className="text-xs text-slate-400">
                        {formatDateTime(incident.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        label={incident.severity}
                        variant={getSeverityVariant(incident.severity)}
                      />
                      <StatusBadge
                        label={incident.status}
                        variant={getStatusVariant(incident.status)}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        </>
      )}
    </Modal>
  );
};

export default ServiceDetailModal;
