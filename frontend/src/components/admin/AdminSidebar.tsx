import {
  ArrowLeft,
  Boxes,
  FolderTree,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Package,
  ShoppingBag,
  X,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import type { AdminCapabilities } from "../../utils/adminPermissions";

export interface AdminNavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  allowed: boolean;
}

interface AdminSidebarProps {
  capabilities: AdminCapabilities;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AdminSidebar({
  capabilities,
  mobileOpen,
  onCloseMobile,
}: AdminSidebarProps) {
  const navItems: AdminNavItem[] = [
    {
      to: "/admin",
      label: "Dashboard",
      icon: LayoutDashboard,
      end: true,
      allowed: true,
    },
    {
      to: "/admin/products",
      label: "Productos",
      icon: Package,
      allowed: capabilities.canManageCatalog,
    },
    {
      to: "/admin/categories",
      label: "Categorías",
      icon: FolderTree,
      allowed: capabilities.canManageCatalog,
    },
    {
      to: "/admin/variants",
      label: "Variantes",
      icon: Layers,
      allowed: capabilities.canManageCatalog,
    },
    {
      to: "/admin/images",
      label: "Imágenes",
      icon: ImageIcon,
      allowed: capabilities.canManageCatalog,
    },
    {
      to: "/admin/inventory",
      label: "Inventario",
      icon: Boxes,
      allowed: capabilities.canManageInventory,
    },
    {
      to: "/admin/orders",
      label: "Pedidos",
      icon: ShoppingBag,
      allowed: capabilities.canManageOrders,
    },
  ];

  const renderNavLinks = (closeOnClick: boolean) => (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-4" aria-label="Navegación administrativa">
      {navItems
        .filter((item) => item.allowed)
        .map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={closeOnClick ? onCloseMobile : undefined}
              className={({ isActive }) =>
                `group flex items-center gap-3 px-3 py-2.5 text-xs font-medium tracking-[0.12em] uppercase transition-colors duration-150 ${
                  isActive
                    ? "bg-atelier-black text-atelier-white"
                    : "text-atelier-charcoal hover:bg-atelier-surface hover:text-atelier-black"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}

      <div className="mt-auto border-t border-atelier-border pt-4">
        <NavLink
          to="/"
          onClick={closeOnClick ? onCloseMobile : undefined}
          className="flex items-center gap-3 px-3 py-2.5 text-xs font-medium tracking-[0.12em] text-atelier-muted uppercase transition-colors duration-150 hover:bg-atelier-surface hover:text-atelier-black"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Volver a la tienda</span>
        </NavLink>
      </div>
    </nav>
  );

  return (
    <>
      {/* Sidebar fijo en escritorio */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-atelier-border bg-atelier-white lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-atelier-border px-6">
          <div>
            <p className="text-sm font-medium tracking-[0.28em] text-atelier-black uppercase">
              ATELIER
            </p>
            <p className="text-[10px] tracking-[0.18em] text-atelier-muted uppercase">
              Administración
            </p>
          </div>
        </div>
        {renderNavLinks(false)}
      </aside>

      {/* Drawer móvil */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menú administrativo"
        >
          <div
            className="fixed inset-0 bg-atelier-black/45 motion-safe:animate-[atelier-fade-in_180ms_ease-out]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col bg-atelier-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-atelier-border px-5">
              <div>
                <p className="text-sm font-medium tracking-[0.28em] text-atelier-black uppercase">
                  ATELIER
                </p>
                <p className="text-[10px] tracking-[0.18em] text-atelier-muted uppercase">
                  Administración
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Cerrar menú"
                className="flex h-9 w-9 items-center justify-center text-atelier-muted hover:text-atelier-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavLinks(true)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
