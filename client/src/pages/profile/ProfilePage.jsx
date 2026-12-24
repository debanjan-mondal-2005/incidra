import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCircle
} from "lucide-react";
import { ProfileSkeleton } from "../../components/common/Skeleton";
import StatusBadge from "../../components/common/StatusBadge";
import { useAuth } from "../../hooks/useAuth";
import { getCurrentUserRequest } from "../../services/authService";
import { formatDateTime } from "../../utils/badgeVariants";

const getInitials = (name) => {
  if (!name || typeof name !== "string") {
    return "IN";
  }
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const ProfilePage = () => {
  const { user, setSession, logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(user);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const fetchProfile = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError("");
      setSuccessMessage("");

      try {
        const freshUser = await getCurrentUserRequest();
        setProfile(freshUser);
        setSession(freshUser);
        if (isManualRefresh) {
          setSuccessMessage("Profile information refreshed.");
        }
      } catch (err) {
        setError(err.message || "Failed to load profile information.");
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [setSession]
  );

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
    navigate("/login", { replace: true });
  };

  if (isLoading) {
    return <ProfileSkeleton />;
  }

  if (error && !profile) {
    return (
      <div className="saas-card flex flex-col items-center justify-center gap-4 p-10 text-center">
        <AlertCircle className="h-8 w-8 text-rose-500" />
        <div>
          <h2 className="text-base font-semibold text-slate-900">Unable to load profile</h2>
          <p className="mt-1 text-sm text-slate-500">{error}</p>
        </div>
        <button type="button" onClick={() => fetchProfile()} className="saas-btn-primary">
          <RefreshCw className="h-4 w-4" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const isActive = profile?.isActive !== false;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">My Profile</h2>
          <p className="text-sm text-slate-500">
            Account details, role permissions, and active session status.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchProfile(true)}
          disabled={isRefreshing}
          className="saas-btn-secondary"
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="saas-card overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-slate-950 via-slate-900 to-blue-900" />
        <div className="px-6 pb-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="-mt-10 flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-gradient-to-br from-blue-600 to-blue-700 text-2xl font-bold text-white shadow-md">
                {getInitials(profile?.name)}
              </div>
              <div className="pt-1 sm:pt-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-xl font-semibold text-slate-900">
                    {profile?.name || "INCIDRA User"}
                  </h3>
                  <StatusBadge
                    dot
                    label={profile?.role || "engineer"}
                    variant={profile?.role === "admin" ? "info" : "neutral"}
                  />
                  <StatusBadge
                    dot
                    label={isActive ? "Active" : "Inactive"}
                    variant={isActive ? "success" : "danger"}
                  />
                </div>
                <p className="mt-0.5 text-sm text-slate-500">{profile?.email || "—"}</p>
              </div>
            </div>

            <button
              type="button"
              disabled={isLoggingOut}
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 transition-all duration-150 hover:bg-rose-100 active:scale-[0.98] disabled:opacity-60"
            >
              {isLoggingOut ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Logging out...</span>
                </>
              ) : (
                <>
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="saas-card p-6 lg:col-span-2">
          <h3 className="mb-4 text-sm font-semibold text-slate-900">Account Information</h3>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <UserCircle className="h-3.5 w-3.5 text-blue-600" />
                <span>Full Name</span>
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-slate-900">
                {profile?.name || "—"}
              </dd>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Mail className="h-3.5 w-3.5 text-blue-600" />
                <span>Email Address</span>
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-slate-900">
                {profile?.email || "—"}
              </dd>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
                <span>Role &amp; Status</span>
              </dt>
              <dd className="mt-1.5 flex items-center gap-2 text-sm font-semibold capitalize text-slate-900">
                <span>{profile?.role || "engineer"}</span>
                <span className="text-slate-300">/</span>
                <span>{isActive ? "Active" : "Inactive"}</span>
              </dd>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Calendar className="h-3.5 w-3.5 text-blue-600" />
                <span>Account Created</span>
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-slate-900">
                {formatDateTime(profile?.createdAt)}
              </dd>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 sm:col-span-2">
              <dt className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Clock className="h-3.5 w-3.5 text-blue-600" />
                <span>Last Login</span>
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-slate-900">
                {formatDateTime(profile?.lastLoginAt)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="saas-card p-6">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">Role Permissions</h3>
          <p className="text-sm leading-relaxed text-slate-600">
            {profile?.role === "admin"
              ? "As an administrator, you have full access to manage services, assign engineers, update or delete incidents, and inspect all system activity logs."
              : "As an engineer, you can report incidents, update and resolve incidents assigned to you, view services, and inspect incident and service activity logs."}
          </p>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
