import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { useAuth } from "../../hooks/useAuth";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import type { ApiError } from "../../types/api.types";

interface LocationState {
  from?: { pathname: string };
  registeredEmail?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginPage() {
  useDocumentTitle("Iniciar sesión");
  const { login, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState | null) ?? null;

  const [email, setEmail] = useState(state?.registeredEmail ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  if (!isLoading && isAuthenticated) {
    return <Navigate to={state?.from?.pathname || "/account"} replace />;
  }

  const validate = (): boolean => {
    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = "El correo electrónico es obligatorio.";
    } else if (!EMAIL_RE.test(trimmedEmail)) {
      errors.email = "Ingresa un correo electrónico válido.";
    }
    if (!password) {
      errors.password = "La contraseña es obligatoria.";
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
      await login({ email: email.trim(), password });
      const destination = state?.from?.pathname || "/account";
      navigate(destination, { replace: true });
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.status === 401) {
        setFormError("Correo electrónico o contraseña incorrectos.");
      } else {
        setFormError(apiErr.message || "No fue posible iniciar sesión.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="atelier-container py-12 sm:py-20">
      <div className="mx-auto max-w-md border border-atelier-border bg-atelier-white p-6 sm:p-10">
        <p className="atelier-eyebrow">Acceso clientes</p>
        <h1 className="mt-2 text-2xl font-light tracking-tight text-atelier-black sm:text-3xl">
          Iniciar sesión
        </h1>
        <p className="mt-2 text-sm text-atelier-muted">
          Ingresa con tu correo electrónico para consultar tus pedidos y tu cuenta.
        </p>

        {state?.from?.pathname === "/checkout" && (
          <Alert variant="info" className="mt-6">
            Inicia sesión para finalizar tu compra. Los productos de tu carrito se conservarán
            automáticamente.
          </Alert>
        )}

        {state?.registeredEmail && (
          <Alert variant="success" className="mt-6">
            Cuenta creada correctamente. Ahora inicia sesión con tu contraseña.
          </Alert>
        )}

        {formError && (
          <Alert variant="error" className="mt-6">
            {formError}
          </Alert>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-medium tracking-[0.14em] text-atelier-black uppercase"
            >
              Correo electrónico
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
              className={`atelier-input mt-2 ${fieldErrors.email ? "atelier-input-error" : ""}`}
              placeholder="nombre@correo.com"
              disabled={submitting}
            />
            {fieldErrors.email && (
              <p id="login-email-error" className="mt-1.5 text-xs text-atelier-error-text">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-medium tracking-[0.14em] text-atelier-black uppercase"
            >
              Contraseña
            </label>
            <div className="relative mt-2">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
                className={`atelier-input pr-11 ${fieldErrors.password ? "atelier-input-error" : ""}`}
                placeholder="••••••••"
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
              <p id="login-password-error" className="mt-1.5 text-xs text-atelier-error-text">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={submitting}
            loadingText="Ingresando..."
          >
            Ingresar
          </Button>
        </form>

        <div className="mt-8 border-t border-atelier-border pt-6 text-center text-xs text-atelier-muted">
          ¿Aún no tienes una cuenta?{" "}
          <Link
            to="/register"
            className="font-medium text-atelier-black underline underline-offset-4 hover:text-atelier-muted"
          >
            Crear cuenta
          </Link>
        </div>
      </div>
    </section>
  );
}
