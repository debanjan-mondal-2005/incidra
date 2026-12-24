import { useEffect, useState } from "react";
import { Activity, AlertCircle, Loader2, UserCheck, X } from "lucide-react";
import Modal from "../common/Modal";
import StatusBadge from "../common/StatusBadge";
import {
  assignIncidentRequest,
  getIncidentActivityRequest
} from "../../services/incidentService";
import {
  formatDateTime,
  getSeverityVariant,
  getStatusVariant
} from "../../utils/badgeVariants";

const IncidentDetailModal = ({
  incident,
  onClose,
  onIncidentUpdated,
  engineers,
  isAdmin
}) => {
  const [activityLogs, setActivityLogs] = useState([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [logsError, setLogsError] = useState("");
  const [selectedAssignee, setSelectedAssignee] = useState("");
  const [isAssigning, setIsAssigning] = useState(false);
  const [assignError, setAssignError] = useState("");

  useEffect(() => {
    if (!incident) {
      return;
    }

    setSelectedAssignee(incident.assignedTo?._id || "");
    setAssignError("");

    let isMounted = true;
    const loadActivity = async () => {
      setIsLoadingLogs(true);
      setLogsError("");
      try {
        const logs = await getIncidentActivityRequest(incident._id);
        if (isMounted) {
          setActivityLogs(logs);
        }
      } catch (error) {
        if (isMounted) {
          setLogsError(error.message || "Failed to load activity history.");
        }
      } finally {
        if (isMounted) {
          setIsLoadingLogs(false);
        }
      }
    };

    loadActivity();

    return () => {
      isMounted = false;
    };
  }, [incident]);

  const handleAssign = async (event) => {
    event.preventDefault();
    if (!selectedAssignee) {
      setAssignError("Please select an engineer.");
      return;
    }

    setIsAssigning(true);
    setAssignError("");
    try {
      const updated = await assignIncidentRequest(incident._id, selectedAssignee);
      onIncidentUpdated(updated);
      const logs = await getIncidentActivityRequest(incident._id);
      setActivityLogs(logs);
    } catch (error) {
      setAssignError(error.message || "Failed to assign engineer.");
    } finally {
      setIsAssigning(false);
    }
  };

  return (
    <Modal isOpen={Boolean(incident)} onClose={onClose} size="2xl">
      {incident && (
        <>
          <div className="mb-5 flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={incident.status} variant={getStatusVariant(incident.status)} />
              <StatusBadge
                label={incident.severity}
                variant={getSeverityVariant(incident.severity)}
              />
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                {incident.priority}
              </span>
            </div>
            <h2 className="mt-2 text-lg font-semibold text-slate-900">{incident.title}</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Description
            </h3>
            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {incident.description}
            </p>
          </div>

          <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-slate-500">Service</p>
              <p className="text-sm font-medium text-slate-900">
                {incident.service?.name || "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Reported By</p>
              <p className="text-sm font-medium text-slate-900">
                {incident.reportedBy?.name || "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Assigned Engineer</p>
              <p className="text-sm font-medium text-slate-900">
                {incident.assignedTo?.name || "Unassigned"}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Created At</p>
              <p className="text-sm font-medium text-slate-900">
                {formatDateTime(incident.createdAt)}
              </p>
            </div>
            {incident.resolvedAt && (
              <div>
                <p className="text-xs text-slate-500">Resolved At</p>
                <p className="text-sm font-medium text-slate-900">
                  {formatDateTime(incident.resolvedAt)}
                </p>
              </div>
            )}
          </div>

          {isAdmin && incident.status !== "closed" && (
            <form
              onSubmit={handleAssign}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <p className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <UserCheck className="h-4 w-4 text-blue-600" />
                <span>Assign / Reassign Engineer</span>
              </p>
              {assignError && (
                <div className="mb-3 flex items-center gap-2 text-xs text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{assignError}</span>
                </div>
              )}
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <select
                  value={selectedAssignee}
                  onChange={(event) => setSelectedAssignee(event.target.value)}
                  className="saas-input flex-1"
                >
                  <option value="">Select an engineer</option>
                  {engineers.map((eng) => (
                    <option key={eng.engineerId} value={eng.engineerId}>
                      {eng.name}
                    </option>
                  ))}
                </select>
                <button type="submit" disabled={isAssigning} className="saas-btn-primary">
                  {isAssigning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Assigning...</span>
                    </>
                  ) : (
                    <span>Assign</span>
                  )}
                </button>
              </div>
            </form>
          )}

          <div>
            <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Activity className="h-4 w-4 text-blue-600" />
              <span>Activity History</span>
            </h3>

            {isLoadingLogs ? (
              <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                <span>Loading activity history...</span>
              </div>
            ) : logsError ? (
              <p className="text-sm text-rose-600">{logsError}</p>
            ) : activityLogs.length === 0 ? (
              <p className="text-sm text-slate-500">No activity recorded for this incident.</p>
            ) : (
              <ul className="space-y-2.5">
                {activityLogs.map((log) => (
                  <li
                    key={log._id}
                    className="rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {log.user?.name || "System"}
                      </span>
                      <span className="text-xs text-slate-400">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{log.description}</p>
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

export default IncidentDetailModal;
