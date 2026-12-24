import { NavLink } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  LayoutDashboard,
  LogOut,
  Server,
  ShieldCheck,
  UserCircle,
  X
} from "lucide-react";
import { APP_NAME } from "../../utils/constants";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/incidents", label: "Incidents", icon: AlertTriangle },
  { to: "/services", label: "Services", icon: Server },
  { to: "/activity-logs", label: "Activity Logs", icon: Activity },
  { to: "/profile", label: "My Profile", icon: UserCircle }
];

const SidebarContent = ({ onClose, onLogout }) => (
  <>
    <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-md shadow-blue-600/30">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-bold tracking-wide text-white">{APP_NAME}</p>
          <p className="text-[11px] font-medium text-blue-300/80">Response Platform</p>
        </div>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      )}
    </div>

    <div className="px-4 pt-5 pb-2">
      <p className="px-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
        Operations
      </p>
    </div>

    <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-5">
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onClose}
          className={({ isActive }) =>
            `group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 ${
              isActive
                ? "bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-md shadow-blue-600/25"
                : "text-slate-300 hover:bg-white/8 hover:text-white"
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  isActive ? "text-white" : "text-slate-400 group-hover:text-blue-400"
                }`}
              />
              <span>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>

    <div className="border-t border-white/10 p-3">
      <button
        type="button"
        onClick={onLogout}
        className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
      >
        <LogOut className="h-4 w-4 shrink-0 text-slate-400" />
        <span>Logout</span>
      </button>
    </div>
  </>
);

const Sidebar = ({ isOpen, onClose, onLogout }) => {
  return (
    <>
      <aside className="hidden w-64 shrink-0 flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100 lg:flex">
        <SidebarContent onLogout={onLogout} />
      </aside>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-[2px] lg:hidden"
              onClick={onClose}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100 shadow-2xl lg:hidden"
            >
              <SidebarContent onClose={onClose} onLogout={onLogout} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default Sidebar;
