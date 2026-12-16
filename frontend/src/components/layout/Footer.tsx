import { Link } from "react-router-dom";

export function Footer() {
  return (
    <footer className="border-t border-[#E8E8E8] bg-[#FFFFFF]">
      <div className="atelier-container py-16">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Link
              to="/"
              className="text-base font-semibold tracking-[0.3em] text-[#111111] uppercase"
            >
              ATELIER
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-6 text-[#777777]">
              Siluetas limpias y prendas esenciales concebidas para permanecer más allá de la
              temporada.
            </p>
          </div>

          <div>
            <h2 className="atelier-eyebrow text-[#111111]">Navegación</h2>
            <ul className="mt-5 space-y-3 text-sm text-[#777777]">
              <li>
                <Link to="/" className="transition-colors hover:text-[#111111]">
                  Inicio
                </Link>
              </li>
              <li>
                <Link to="/catalog" className="transition-colors hover:text-[#111111]">
                  Catálogo
                </Link>
              </li>
              <li>
                <Link to="/cart" className="transition-colors hover:text-[#111111]">
                  Carrito
                </Link>
              </li>
              <li>
                <Link to="/account" className="transition-colors hover:text-[#111111]">
                  Mi cuenta
                </Link>
              </li>
              <li>
                <Link to="/login" className="transition-colors hover:text-[#111111]">
                  Ingresar
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="atelier-eyebrow text-[#111111]">Información legal</h2>
            <ul className="mt-5 space-y-3 text-sm text-[#777777]">
              <li>
                <span className="cursor-default">Términos y condiciones</span>
              </li>
              <li>
                <span className="cursor-default">Política de privacidad</span>
              </li>
              <li>
                <span className="cursor-default">Cambios y devoluciones</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-[#E8E8E8] pt-8 text-xs text-[#777777] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} ATELIER. Todos los derechos reservados.</p>
          <p className="tracking-[0.12em] uppercase">Bogotá · Colombia</p>
        </div>
      </div>
    </footer>
  );
}
