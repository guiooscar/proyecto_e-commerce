import { useMemo, useState } from "react";
import { Outlet } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { getAdminCapabilities } from "../../utils/adminPermissions";
import { AdminHeader } from "./AdminHeader";
import { AdminSidebar } from "./AdminSidebar";

export function AdminLayout() {
  useDocumentTitle("Panel Administrativo | ATELIER");
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const capabilities = useMemo(() => getAdminCapabilities(user), [user]);

  return (
    <div className="flex min-h-screen bg-atelier-elevated text-atelier-black">
      <AdminSidebar
        capabilities={capabilities}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1320px] motion-safe:animate-[atelier-fade-in_200ms_ease-out]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
