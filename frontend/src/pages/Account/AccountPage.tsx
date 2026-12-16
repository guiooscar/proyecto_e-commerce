import { LogOut, MapPin, Package, ShieldCheck, User } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Alert } from "../../components/ui/Alert";
import { useAuth } from "../../hooks/useAuth";

type AccountTab = "profile" | "orders" | "addresses";

const TABS: { id: AccountTab; label: string; icon: typeof User }[] = [
  { id: "profile", label: "Mi perfil", icon: User },
  { id: "orders", label: "Mis pedidos", icon: Package },
  { id: "addresses", label: "Mis direcciones", icon: MapPin },
];

export function AccountPage() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<AccountTab>("profile");

  const handleLogout = () => {
    navigate("/", { replace: true });
    queueMicrotask(logout);
  };

  if (!user) {
    return null;
  }

  const fullName =
    [user.first_name, user.last_name].filter(Boolean).join(" ") || "Cliente ATELIER";

  return (
    <section className="atelier-container py-10 sm:py-16">
      <div className="flex flex-col justify-between gap-4 border-b border-atelier-border pb-8 sm:flex-row sm:items-end">
        <div>
          <p className="atelier-eyebrow">Área personal</p>
          <h1 className="mt-2 text-3xl font-light tracking-tight text-atelier-black sm:text-4xl">
            Mi cuenta
          </h1>
          <p className="mt-2 text-sm text-atelier-muted">
            Sesión activa como <span className="text-atelier-black">{user.email}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="atelier-btn-danger self-start sm:self-auto"
        >
          <LogOut className="h-3.5 w-3.5" />
          Cerrar sesión
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:mt-10 lg:grid-cols-12 lg:gap-10">
        {/* Navegación interna: tabs horizontales en móvil, sidebar en escritorio */}
        <aside className="lg:col-span-3">
          <nav
            aria-label="Navegación de cuenta"
            className="flex overflow-x-auto border border-atelier-border bg-atelier-white lg:flex-col lg:divide-y lg:divide-atelier-border"
          >
            {TABS.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-12 shrink-0 items-center gap-2.5 px-4 py-3 text-left text-xs font-medium tracking-[0.14em] uppercase transition-colors lg:px-5 lg:py-4 ${
                    isActive
                      ? "bg-atelier-black text-atelier-white"
                      : "text-atelier-charcoal hover:bg-atelier-surface"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Contenido */}
        <div className="lg:col-span-9">
          {activeTab === "profile" && (
            <div className="border border-atelier-border bg-atelier-white p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-atelier-border pb-5">
                <div>
                  <h2 className="text-lg font-medium text-atelier-black">
                    Información del perfil
                  </h2>
                  <p className="mt-1 text-xs text-atelier-muted">
                    Datos registrados en tu cuenta ATELIER.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 border border-atelier-success-border bg-atelier-success-bg px-3 py-1 text-[11px] font-medium tracking-[0.12em] text-atelier-success-text uppercase">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Sesión verificada
                </span>
              </div>

              <dl className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <dt className="atelier-eyebrow">Nombre completo</dt>
                  <dd className="mt-1.5 text-sm text-atelier-black">{fullName}</dd>
                </div>
                <div>
                  <dt className="atelier-eyebrow">Correo electrónico</dt>
                  <dd className="mt-1.5 text-sm text-atelier-black">{user.email}</dd>
                </div>
                <div>
                  <dt className="atelier-eyebrow">Tipo de cuenta</dt>
                  <dd className="mt-1.5 text-sm text-atelier-black">
                    {user.groups.length > 0 ? user.groups.join(", ") : "Customer"}
                  </dd>
                </div>
              </dl>

              {isAdmin && (
                <div className="mt-8 border-t border-atelier-border pt-6">
                  <Link to="/admin" className="atelier-btn-secondary">
                    Ir al panel administrativo
                  </Link>
                </div>
              )}

              <Alert variant="info" className="mt-8">
                Modo consulta: la edición de perfil y cambio de contraseña se habilitarán cuando se
                incorpore el endpoint correspondiente en el backend.
              </Alert>
            </div>
          )}

          {activeTab === "orders" && (
            <div className="border border-atelier-border bg-atelier-white p-6 sm:p-8">
              <p className="atelier-eyebrow">Próxima fase</p>
              <h2 className="mt-2 text-lg font-medium text-atelier-black">
                Historial de pedidos
              </h2>
              <p className="mt-2 text-sm text-atelier-muted">
                La consulta interactiva de pedidos y seguimiento de envíos se conectará en la fase
                de checkout y pagos.
              </p>
            </div>
          )}

          {activeTab === "addresses" && (
            <div className="border border-atelier-border bg-atelier-white p-6 sm:p-8">
              <p className="atelier-eyebrow">Próxima fase</p>
              <h2 className="mt-2 text-lg font-medium text-atelier-black">
                Direcciones de envío
              </h2>
              <p className="mt-2 text-sm text-atelier-muted">
                La gestión de direcciones de envío se habilitará junto con el flujo de checkout.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
