import { Menu, User, X } from "lucide-react";
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { CartBadgeLink } from "../cart/CartBadgeLink";

interface HeaderProps {
  canAccessAdmin?: boolean;
  cartItemCount?: number;
}

const PUBLIC_NAV_ITEMS = [
  { to: "/", label: "Inicio", end: true },
  { to: "/catalog", label: "Catálogo", end: false },
  { to: "/account", label: "Cuenta", end: false },
];

export function Header({ canAccessAdmin = false, cartItemCount = 0 }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = canAccessAdmin
    ? [...PUBLIC_NAV_ITEMS, { to: "/admin", label: "Admin", end: false }]
    : PUBLIC_NAV_ITEMS;

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8E8E8] bg-[#FFFFFF]/95 backdrop-blur-xs">
      <div className="atelier-container flex h-16 items-center justify-between sm:h-20">
        {/* Navegación izquierda (desktop) + botón móvil */}
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center text-[#111111] transition-colors hover:bg-[#F5F5F3] md:hidden"
            aria-label={mobileOpen ? "Cerrar menú de navegación" : "Abrir menú de navegación"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link
            to="/"
            className="text-lg font-semibold tracking-[0.3em] text-[#111111] uppercase sm:text-xl"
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
                      ? "text-[#111111] underline decoration-[#111111] underline-offset-8"
                      : "text-[#777777] hover:text-[#111111]"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Acciones derecha */}
        <div className="flex items-center gap-5 sm:gap-7">
          <Link
            to="/login"
            className="hidden items-center gap-1.5 text-xs font-medium tracking-[0.14em] text-[#333333] uppercase transition-colors hover:text-[#111111] sm:inline-flex"
          >
            <User className="h-4 w-4 stroke-[1.75]" />
            <span>Ingresar</span>
          </Link>
          <CartBadgeLink itemCount={cartItemCount} />
        </div>
      </div>

      {/* Menú móvil desplegable */}
      {mobileOpen && (
        <div className="border-t border-[#E8E8E8] bg-[#FFFFFF] md:hidden">
          <nav
            className="atelier-container flex flex-col divide-y divide-[#E8E8E8] py-2"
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
                    isActive ? "text-[#111111]" : "text-[#777777]"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 py-4 text-xs font-medium tracking-[0.18em] text-[#333333] uppercase"
            >
              <User className="h-4 w-4 stroke-[1.75]" />
              Ingresar
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
