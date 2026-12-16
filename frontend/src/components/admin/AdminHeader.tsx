import { LogOut, Menu, User } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

const SECTION_TITLES: Record<string, string> = {
  "/admin": "Dashboard",
  "/admin/products": "Productos",
  "/admin/categories": "Categorías",
  "/admin/variants": "Variantes",
  "/admin/images": "Imágenes",
  "/admin/inventory": "Inventario",
  "/admin/orders": "Pedidos",
};

interface AdminHeaderProps {
  onOpenMobileMenu: () => void;
}

export function AdminHeader({ onOpenMobileMenu }: AdminHeaderProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const normalizedPath = location.pathname.replace(/\/+$/, "") || "/admin";
  const currentSection = SECTION_TITLES[normalizedPath] ?? "Panel administrativo";

  const displayName = user
    ? [user.first_name, user.last_name].filter(Boolean).join(" ").trim() ||
      user.email
    : "Administrador";

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-atelier-border bg-atelier-white/95 px-4 backdrop-blur-xs sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menú administrativo"
          className="flex h-9 w-9 items-center justify-center border border-atelier-border text-atelier-black transition-colors hover:bg-atelier-surface lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="min-w-0">
          <p className="text-[10px] tracking-[0.18em] text-atelier-muted uppercase">
            Panel administrativo
          </p>
          <h1 className="truncate text-sm font-medium tracking-tight text-atelier-black sm:text-base">
            {currentSection}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        <Link
          to="/account"
          className="flex items-center gap-2 border border-transparent px-2.5 py-1.5 text-xs text-atelier-charcoal transition-colors hover:border-atelier-border hover:bg-atelier-surface"
          title="Ir a mi cuenta"
        >
          <span className="flex h-7 w-7 items-center justify-center border border-atelier-border bg-atelier-surface text-atelier-black">
            <User className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="hidden max-w-[180px] truncate sm:inline">
            {displayName}
          </span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex min-h-9 items-center gap-1.5 border border-atelier-border px-3 py-1.5 text-[11px] font-medium tracking-[0.12em] text-atelier-charcoal uppercase transition-colors hover:border-atelier-black hover:bg-atelier-black hover:text-atelier-white"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Cerrar sesión</span>
        </button>
      </div>
    </header>
  );
}
