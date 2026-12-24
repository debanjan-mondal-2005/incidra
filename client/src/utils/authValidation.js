const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_COMPLEXITY_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,72}$/;

export const getPasswordStrength = (password = "") => {
  const checks = {
    minLength: password.length >= 8 && password.length <= 72,
    hasUpperAndLower: /[a-z]/.test(password) && /[A-Z]/.test(password),
    hasDigit: /\d/.test(password),
    hasSpecial: /[^A-Za-z0-9]/.test(password)
  };

  const score = Object.values(checks).filter(Boolean).length;
  const labels = ["Weak", "Weak", "Fair", "Good", "Strong"];

  return {
    score,
    label: password.length > 0 ? labels[score] : "",
    checks
  };
};

export const validateLoginForm = ({ email, password }) => {
  const errors = {};

  if (!email || !EMAIL_REGEX.test(email.trim())) {
    errors.email = "Please enter a valid email address.";
  }

  if (!password) {
    errors.password = "Password is required.";
  }

  return errors;
};

export const validateRegisterForm = ({ name, email, password, confirmPassword }) => {
  const errors = {};
  const trimmedName = (name || "").trim();

  if (trimmedName.length < 2 || trimmedName.length > 80) {
    errors.name = "Full name must be between 2 and 80 characters.";
  }

  if (!email || !EMAIL_REGEX.test(email.trim())) {
    errors.email = "Please enter a valid email address.";
  }

  if (!password || !PASSWORD_COMPLEXITY_REGEX.test(password)) {
    errors.password =
      "Password must be 8–72 characters with uppercase, lowercase, number, and special character.";
  }

  if (confirmPassword !== undefined && password !== confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
};
