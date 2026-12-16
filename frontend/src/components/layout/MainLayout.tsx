import { Outlet } from "react-router-dom";
import { CartDrawer } from "../cart/CartDrawer";
import { Footer } from "./Footer";
import { Header } from "./Header";

export function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-atelier-black focus:px-4 focus:py-2.5 focus:text-xs focus:font-medium focus:tracking-[0.14em] focus:text-atelier-white focus:uppercase"
      >
        Saltar al contenido principal
      </a>
      <Header />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
    </div>
  );
}
