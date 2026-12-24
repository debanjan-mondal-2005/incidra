import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  User
} from "lucide-react";
import AuthLayout from "../../components/auth/AuthLayout";
import PasswordInput from "../../components/common/PasswordInput";
import { useToast } from "../../hooks/useToast";
import { registerRequest } from "../../services/authService";
import {
  getPasswordStrength,
  validateRegisterForm
} from "../../utils/authValidation";

const STRENGTH_BAR_COLORS = {
  1: "bg-rose-500",
  2: "bg-amber-500",
  3: "bg-blue-500",
  4: "bg-emerald-500"
};

const STRENGTH_TEXT_COLORS = {
  1: "text-rose-600",
  2: "text-amber-600",
  3: "text-blue-600",
  4: "text-emerald-600"
};

const RegisterPage = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: ""
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const passwordStrength = useMemo(
    () => getPasswordStrength(formData.password),
    [formData.password]
  );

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

  const handleSubmit = async (event) => {
    event.preventDefault();
    setApiError("");
    setSuccessMessage("");

    const errors = validateRegisterForm(formData);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      const trimmedEmail = formData.email.trim();
      await registerRequest({
        name: formData.name.trim(),
        email: trimmedEmail,
        password: formData.password
      });
      setSuccessMessage("Account created successfully. Redirecting to sign in...");
      showToast({
        type: "success",
        message: "Account created successfully. Please sign in."
      });
      navigate("/login", {
        replace: true,
        state: {
          registeredEmail: trimmedEmail,
          message: "Account created successfully. Sign in with your credentials."
        }
      });
    } catch (error) {
      setApiError(error.message || "Unable to create account. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join your engineering team on INCIDRA."
    >
      {apiError && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{apiError}</span>
        </motion.div>
      )}

      {successMessage && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </motion.div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="register-name" className="mb-1.5 block text-sm font-medium text-slate-700">
            Full Name
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="register-name"
              name="name"
              type="text"
              value={formData.name}
              onChange={handleChange}
              placeholder="Alice Engineer"
              autoComplete="name"
              aria-invalid={Boolean(fieldErrors.name)}
              className={`saas-input pl-10 ${
                fieldErrors.name
                  ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                  : ""
              }`}
            />
          </div>
          {fieldErrors.name && (
            <p className="mt-1.5 text-xs text-rose-600">{fieldErrors.name}</p>
          )}
        </div>

        <div>
          <label htmlFor="register-email" className="mb-1.5 block text-sm font-medium text-slate-700">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="register-email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="alice@incidra.io"
              autoComplete="email"
              aria-invalid={Boolean(fieldErrors.email)}
              className={`saas-input pl-10 ${
                fieldErrors.email
                  ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                  : ""
              }`}
            />
          </div>
          {fieldErrors.email && (
            <p className="mt-1.5 text-xs text-rose-600">{fieldErrors.email}</p>
          )}
        </div>

        <div>
          <PasswordInput
            id="register-password"
            name="password"
            label="Password"
            icon={Lock}
            value={formData.password}
            onChange={handleChange}
            placeholder="Create a strong password"
            autoComplete="new-password"
            error={fieldErrors.password}
          />

          {formData.password.length > 0 && (
            <div className="mt-2.5 space-y-2 rounded-lg border border-slate-100 bg-slate-50 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-500">Password strength</span>
                <span
                  className={`font-semibold ${
                    STRENGTH_TEXT_COLORS[Math.max(1, passwordStrength.score)] || "text-rose-600"
                  }`}
                >
                  {passwordStrength.label}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((level) => {
                  const activeScore = Math.max(1, passwordStrength.score);
                  return (
                    <div
                      key={level}
                      className={`h-1.5 rounded-full transition-colors duration-200 ${
                        activeScore >= level
                          ? STRENGTH_BAR_COLORS[activeScore]
                          : "bg-slate-200"
                      }`}
                    />
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-0.5 text-[11px]">
                {[
                  { key: "minLength", label: "8+ characters" },
                  { key: "hasUpperAndLower", label: "Upper & lowercase" },
                  { key: "hasDigit", label: "Number (0–9)" },
                  { key: "hasSpecial", label: "Special character" }
                ].map(({ key, label }) => {
                  const passed = passwordStrength.checks[key];
                  return (
                    <span
                      key={key}
                      className={`flex items-center gap-1 ${
                        passed ? "text-emerald-700" : "text-slate-400"
                      }`}
                    >
                      <Check className={`h-3 w-3 ${passed ? "opacity-100" : "opacity-40"}`} />
                      <span>{label}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <PasswordInput
          id="register-confirm-password"
          name="confirmPassword"
          label="Confirm Password"
          icon={Lock}
          value={formData.confirmPassword}
          onChange={handleChange}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          error={fieldErrors.confirmPassword}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="saas-btn-primary w-full py-2.5"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Creating account...</span>
            </>
          ) : (
            <span>Create Account</span>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-blue-600 hover:text-blue-700">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default RegisterPage;
