import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

export function Footer() {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <footer className="border-t border-atelier-border bg-atelier-white">
      <div className="atelier-container py-16">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Link
              to="/"
              className="text-base font-semibold tracking-[0.3em] text-atelier-black uppercase"
            >
              ATELIER
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-6 text-atelier-muted">
              Siluetas limpias y prendas esenciales concebidas para permanecer más allá de la
              temporada.
            </p>
          </div>

          <div>
            <h2 className="atelier-eyebrow text-atelier-black">Navegación</h2>
            <ul className="mt-5 space-y-3 text-sm text-atelier-muted">
              <li>
                <Link to="/" className="transition-colors hover:text-atelier-black">
                  Inicio
                </Link>
              </li>
              <li>
                <Link to="/catalog" className="transition-colors hover:text-atelier-black">
                  Catálogo
                </Link>
              </li>
              <li>
                <Link to="/cart" className="transition-colors hover:text-atelier-black">
                  Carrito
                </Link>
              </li>
              {!isLoading &&
                (isAuthenticated ? (
                  <li>
                    <Link to="/account" className="transition-colors hover:text-atelier-black">
                      Mi cuenta
                    </Link>
                  </li>
                ) : (
                  <>
                    <li>
                      <Link to="/login" className="transition-colors hover:text-atelier-black">
                        Ingresar
                      </Link>
                    </li>
                    <li>
                      <Link to="/register" className="transition-colors hover:text-atelier-black">
                        Crear cuenta
                      </Link>
                    </li>
                  </>
                ))}
            </ul>
          </div>

          <div>
            <h2 className="atelier-eyebrow text-atelier-black">Información legal</h2>
            <ul className="mt-5 space-y-3 text-sm text-atelier-muted">
              <li>
                <span>Términos y condiciones</span>
              </li>
              <li>
                <span>Política de privacidad</span>
              </li>
              <li>
                <span>Cambios y devoluciones</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-atelier-border pt-8 text-xs text-atelier-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} ATELIER. Todos los derechos reservados.</p>
          <p className="tracking-[0.12em] uppercase">Bogotá · Colombia</p>
        </div>
      </div>
    </footer>
  );
}
