import { motion } from "motion/react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { APP_NAME, APP_TAGLINE } from "../../utils/constants";

const HIGHLIGHTS = [
  "Real-time incident triage and assignment workflows",
  "Role-based access control for admins and engineers",
  "Full audit trail across services and incident lifecycles"
];

const AuthLayout = ({ title, subtitle, children }) => {
  return (
    <div className="flex min-h-screen overflow-x-hidden bg-slate-100">
      <motion.div
        initial={{ opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-12 text-white lg:flex"
      >
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-blue-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-blue-500/15 blur-3xl" />

        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-lg shadow-blue-600/30">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <p className="text-base font-bold tracking-wide text-white">{APP_NAME}</p>
              <p className="text-xs text-slate-300">{APP_TAGLINE}</p>
            </div>
          </div>

          <span className="saas-glass inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium text-blue-200">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Enterprise Ready
          </span>
        </div>

        <div className="relative max-w-md space-y-6">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-white">
            Coordinate incident response with speed and clarity.
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Centralize service health, ownership, and resolution timelines in one unified operational workspace.
          </p>
          <div className="space-y-2.5 pt-2">
            {HIGHLIGHTS.map((item) => (
              <div
                key={item}
                className="saas-glass flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-slate-100"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-400" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-slate-400">
          &copy; {new Date().getFullYear()} {APP_NAME}. Enterprise Incident Operations.
        </p>
      </motion.div>

      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="w-full max-w-md"
        >
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">{APP_NAME}</p>
              <p className="text-xs text-slate-500">{APP_TAGLINE}</p>
            </div>
          </div>

          <div className="saas-card p-6 shadow-lg shadow-slate-200/70 sm:p-8">
            <div className="mb-6">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
              <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
            </div>
            {children}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default AuthLayout;
