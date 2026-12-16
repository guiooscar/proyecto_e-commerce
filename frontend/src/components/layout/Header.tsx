import { LogOut, Menu, Search, User, X } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { CartBadge } from "../cart/CartBadge";

export function Header() {
  const { isAuthenticated, isAdmin, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: "/", label: "Inicio", end: true },
    { to: "/catalog", label: "Catálogo", end: false },
    ...(!isLoading && isAuthenticated ? [{ to: "/account", label: "Mi cuenta", end: false }] : []),
    ...(!isLoading && isAdmin ? [{ to: "/admin", label: "Admin", end: false }] : []),
  ];

  const handleLogout = () => {
    setMobileOpen(false);
    navigate("/", { replace: true });
    queueMicrotask(logout);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-atelier-border bg-atelier-white/95 backdrop-blur-xs">
      <div className="atelier-container flex h-16 items-center justify-between gap-2 sm:h-20">
        <div className="flex items-center gap-3 sm:gap-6">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-11 w-11 items-center justify-center text-atelier-black transition-colors hover:bg-atelier-surface md:hidden"
            aria-label={mobileOpen ? "Cerrar menú de navegación" : "Abrir menú de navegación"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link
            to="/"
            className="text-base font-semibold tracking-[0.3em] text-atelier-black uppercase sm:text-xl"
          >
            ATELIER
          </Link>

          <nav
            className="hidden items-center gap-8 pl-6 md:flex"
            aria-label="Navegación principal"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `text-xs font-medium tracking-[0.16em] uppercase transition-colors ${
                    isActive
                      ? "text-atelier-black underline decoration-atelier-black underline-offset-8"
                      : "text-atelier-muted hover:text-atelier-black"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-5">
          <Link
            to="/catalog"
            aria-label="Buscar en el catálogo"
            className="inline-flex h-11 w-11 items-center justify-center text-atelier-charcoal transition-colors hover:bg-atelier-surface hover:text-atelier-black"
          >
            <Search className="h-4 w-4 stroke-[1.75]" />
          </Link>

          {!isLoading &&
            (isAuthenticated ? (
              <>
                <Link
                  to="/account"
                  aria-label="Mi cuenta"
                  className="inline-flex h-11 w-11 items-center justify-center text-atelier-charcoal transition-colors hover:bg-atelier-surface hover:text-atelier-black sm:hidden"
                >
                  <User className="h-4 w-4 stroke-[1.75]" />
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="hidden items-center gap-1.5 text-xs font-medium tracking-[0.14em] text-atelier-charcoal uppercase transition-colors hover:text-atelier-black sm:inline-flex"
                >
                  <LogOut className="h-4 w-4 stroke-[1.75]" />
                  <span>Cerrar sesión</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                aria-label="Iniciar sesión"
                className="inline-flex h-11 items-center gap-1.5 px-2 text-xs font-medium tracking-[0.14em] text-atelier-charcoal uppercase transition-colors hover:text-atelier-black"
              >
                <User className="h-4 w-4 stroke-[1.75]" />
                <span className="hidden sm:inline">Ingresar</span>
              </Link>
            ))}

          <CartBadge />
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-atelier-border bg-atelier-white md:hidden">
          <nav
            className="atelier-container flex flex-col divide-y divide-atelier-border py-2"
            aria-label="Navegación móvil"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `py-4 text-xs font-medium tracking-[0.18em] uppercase ${
                    isActive ? "text-atelier-black" : "text-atelier-muted"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            {!isLoading &&
              (isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-2 py-4 text-left text-xs font-medium tracking-[0.18em] text-atelier-error-text uppercase"
                >
                  <LogOut className="h-4 w-4 stroke-[1.75]" />
                  Cerrar sesión
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 py-4 text-xs font-medium tracking-[0.18em] text-atelier-charcoal uppercase"
                >
                  <User className="h-4 w-4 stroke-[1.75]" />
                  Ingresar
                </Link>
              ))}
          </nav>
        </div>
      )}
    </header>
  );
}
