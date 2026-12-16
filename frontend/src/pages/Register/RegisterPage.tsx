import { Check, Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { useAuth } from "../../hooks/useAuth";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import type { ApiError } from "../../types/api.types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FieldErrors {
  first_name?: string;
  last_name?: string;
  email?: string;
  password?: string;
  passwordConfirm?: string;
}

export function RegisterPage() {
  useDocumentTitle("Crear cuenta");
  const { register, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/account" replace />;
  }

  const hasMinLength = password.length >= 8;
  const isNotNumericOnly = password.length > 0 && !/^\d+$/.test(password);
  const passwordsMatch = passwordConfirm.length > 0 && password === passwordConfirm;

  const validate = (): boolean => {
    const errors: FieldErrors = {};
    const trimmedEmail = email.trim();

    if (!firstName.trim()) {
      errors.first_name = "El nombre es obligatorio.";
    }
    if (!lastName.trim()) {
      errors.last_name = "El apellido es obligatorio.";
    }
    if (!trimmedEmail) {
      errors.email = "El correo electrónico es obligatorio.";
    } else if (!EMAIL_RE.test(trimmedEmail)) {
      errors.email = "Ingresa un correo electrónico válido.";
    }
    if (!password) {
      errors.password = "La contraseña es obligatoria.";
    } else if (!hasMinLength) {
      errors.password = "La contraseña debe tener al menos 8 caracteres.";
    } else if (!isNotNumericOnly) {
      errors.password = "La contraseña no puede ser completamente numérica.";
    }
    if (password !== passwordConfirm) {
      errors.passwordConfirm = "Las contraseñas no coinciden.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) {
      return;
    }
    setFormError(null);
    if (!validate()) {
      return;
    }

    setSubmitting(true);
    try {
      const created = await register({
        email: email.trim(),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        password,
      });
      navigate("/login", {
        replace: true,
        state: { registeredEmail: created.email },
      });
    } catch (err) {
      const apiErr = err as ApiError;
      const details = apiErr.details;
      if (details) {
        const nextErrors: FieldErrors = {};
        if (Array.isArray(details.email) && typeof details.email[0] === "string") {
          nextErrors.email = details.email[0];
        }
        if (Array.isArray(details.password) && typeof details.password[0] === "string") {
          nextErrors.password = details.password[0];
        }
        if (Array.isArray(details.first_name) && typeof details.first_name[0] === "string") {
          nextErrors.first_name = details.first_name[0];
        }
        if (Array.isArray(details.last_name) && typeof details.last_name[0] === "string") {
          nextErrors.last_name = details.last_name[0];
        }
        if (Object.keys(nextErrors).length > 0) {
          setFieldErrors(nextErrors);
          return;
        }
      }
      setFormError(apiErr.message || "No se pudo completar el registro.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="atelier-container py-12 sm:py-20">
      <div className="mx-auto max-w-md border border-atelier-border bg-atelier-white p-6 sm:p-10">
        <p className="atelier-eyebrow">Nueva cuenta</p>
        <h1 className="mt-2 text-2xl font-light tracking-tight text-atelier-black sm:text-3xl">
          Crear cuenta
        </h1>
        <p className="mt-2 text-sm text-atelier-muted">
          Regístrate para guardar tus direcciones y hacer seguimiento a tus pedidos.
        </p>

        {formError && (
          <Alert variant="error" className="mt-6">
            {formError}
          </Alert>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="reg-first-name"
                className="block text-xs font-medium tracking-[0.14em] text-atelier-black uppercase"
              >
                Nombre
              </label>
              <input
                id="reg-first-name"
                type="text"
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                aria-invalid={Boolean(fieldErrors.first_name)}
                aria-describedby={fieldErrors.first_name ? "reg-first-name-error" : undefined}
                className={`atelier-input mt-2 ${fieldErrors.first_name ? "atelier-input-error" : ""}`}
                disabled={submitting}
              />
              {fieldErrors.first_name && (
                <p id="reg-first-name-error" className="mt-1.5 text-xs text-atelier-error-text">
                  {fieldErrors.first_name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="reg-last-name"
                className="block text-xs font-medium tracking-[0.14em] text-atelier-black uppercase"
              >
                Apellido
              </label>
              <input
                id="reg-last-name"
                type="text"
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                aria-invalid={Boolean(fieldErrors.last_name)}
                aria-describedby={fieldErrors.last_name ? "reg-last-name-error" : undefined}
                className={`atelier-input mt-2 ${fieldErrors.last_name ? "atelier-input-error" : ""}`}
                disabled={submitting}
              />
              {fieldErrors.last_name && (
                <p id="reg-last-name-error" className="mt-1.5 text-xs text-atelier-error-text">
                  {fieldErrors.last_name}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="block text-xs font-medium tracking-[0.14em] text-atelier-black uppercase"
            >
              Correo electrónico
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "reg-email-error" : undefined}
              className={`atelier-input mt-2 ${fieldErrors.email ? "atelier-input-error" : ""}`}
              placeholder="nombre@correo.com"
              disabled={submitting}
            />
            {fieldErrors.email && (
              <p id="reg-email-error" className="mt-1.5 text-xs text-atelier-error-text">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="reg-password"
              className="block text-xs font-medium tracking-[0.14em] text-atelier-black uppercase"
            >
              Contraseña
            </label>
            <div className="relative mt-2">
              <input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password
                    ? "reg-password-error reg-password-rules"
                    : "reg-password-rules"
                }
                className={`atelier-input pr-11 ${fieldErrors.password ? "atelier-input-error" : ""}`}
                placeholder="Mínimo 8 caracteres"
                disabled={submitting}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-atelier-muted hover:text-atelier-black"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p id="reg-password-error" className="mt-1.5 text-xs text-atelier-error-text">
                {fieldErrors.password}
              </p>
            )}
            <ul id="reg-password-rules" className="mt-2.5 space-y-1 text-[11px] text-atelier-muted">
              <li className={`flex items-center gap-1.5 ${hasMinLength ? "text-atelier-success-text" : ""}`}>
                <Check className="h-3 w-3" />
                Al menos 8 caracteres
              </li>
              <li className={`flex items-center gap-1.5 ${isNotNumericOnly ? "text-atelier-success-text" : ""}`}>
                <Check className="h-3 w-3" />
                No puede ser solo numérica
              </li>
            </ul>
          </div>

          <div>
            <label
              htmlFor="reg-password-confirm"
              className="block text-xs font-medium tracking-[0.14em] text-atelier-black uppercase"
            >
              Confirmar contraseña
            </label>
            <div className="relative mt-2">
              <input
                id="reg-password-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                aria-invalid={Boolean(fieldErrors.passwordConfirm)}
                aria-describedby={fieldErrors.passwordConfirm ? "reg-confirm-error" : undefined}
                className={`atelier-input pr-11 ${fieldErrors.passwordConfirm ? "atelier-input-error" : ""}`}
                placeholder="Repite tu contraseña"
                disabled={submitting}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-atelier-muted hover:text-atelier-black"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.passwordConfirm ? (
              <p id="reg-confirm-error" className="mt-1.5 text-xs text-atelier-error-text">
                {fieldErrors.passwordConfirm}
              </p>
            ) : passwordsMatch ? (
              <p className="mt-1.5 text-[11px] text-atelier-success-text">
                Las contraseñas coinciden.
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={submitting}
            loadingText="Creando cuenta..."
          >
            Crear cuenta
          </Button>
        </form>

        <div className="mt-8 border-t border-atelier-border pt-6 text-center text-xs text-atelier-muted">
          ¿Ya tienes una cuenta?{" "}
          <Link
            to="/login"
            className="font-medium text-atelier-black underline underline-offset-4 hover:text-atelier-muted"
          >
            Iniciar sesión
          </Link>
        </div>
      </div>
    </section>
  );
}
