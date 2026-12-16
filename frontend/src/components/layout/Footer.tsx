import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

type PolicyKey = "terms" | "privacy" | "returns";

const POLICIES: Record<PolicyKey, { title: string; eyebrow: string; paragraphs: string[] }> = {
  terms: {
    eyebrow: "Información legal",
    title: "Términos y condiciones",
    paragraphs: [
      "Las prendas publicadas en ATELIER muestran precios en pesos colombianos (COP) y disponibilidad en tiempo real por talla y color.",
      "La reserva de inventario se confirma únicamente al completar el proceso de compra. Los pagos electrónicos se procesan mediante pasarelas certificadas.",
    ],
  },
  privacy: {
    eyebrow: "Protección de datos",
    title: "Política de privacidad",
    paragraphs: [
      "ATELIER utiliza tus datos personales exclusivamente para gestionar tu cuenta, procesar pedidos, coordinar entregas y enviar notificaciones relacionadas con tus compras.",
      "No comercializamos ni compartimos información personal con terceros ajenos a la operación logística o de pagos.",
    ],
  },
  returns: {
    eyebrow: "Garantía de compra",
    title: "Cambios y devoluciones",
    paragraphs: [
      "Puedes solicitar cambio de talla o devolución dentro de los 30 días calendario posteriores a la entrega, siempre que la prenda conserve sus etiquetas y se encuentre sin uso.",
      "Para iniciar una solicitud de cambio o garantía, escríbenos a hola@atelier.co indicando tu número de pedido.",
    ],
  },
};

export function Footer() {
  const { isAuthenticated, isLoading } = useAuth();
  const [activePolicy, setActivePolicy] = useState<PolicyKey | null>(null);

  useEffect(() => {
    if (!activePolicy) {
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActivePolicy(null);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [activePolicy]);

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
            <p className="mt-4 text-xs text-atelier-muted">
              Atención al cliente:{" "}
              <a
                href="mailto:hola@atelier.co"
                className="text-atelier-black underline underline-offset-4 transition-colors hover:text-atelier-muted"
              >
                hola@atelier.co
              </a>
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
                <button
                  type="button"
                  onClick={() => setActivePolicy("terms")}
                  className="text-left transition-colors hover:text-atelier-black hover:underline hover:underline-offset-4"
                >
                  Términos y condiciones
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy("privacy")}
                  className="text-left transition-colors hover:text-atelier-black hover:underline hover:underline-offset-4"
                >
                  Política de privacidad
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy("returns")}
                  className="text-left transition-colors hover:text-atelier-black hover:underline hover:underline-offset-4"
                >
                  Cambios y devoluciones
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-atelier-border pt-8 text-xs text-atelier-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} ATELIER. Todos los derechos reservados.</p>
          <p className="tracking-[0.12em] uppercase">Bogotá · Colombia · Pagos vía Wompi</p>
        </div>
      </div>

      {activePolicy && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-modal-title"
        >
          <button
            type="button"
            onClick={() => setActivePolicy(null)}
            aria-label="Cerrar ventana legal"
            className="fixed inset-0 bg-atelier-black/50"
          />
          <div className="relative z-10 w-full max-w-lg border border-atelier-border bg-atelier-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4 border-b border-atelier-border pb-4">
              <div>
                <p className="atelier-eyebrow">{POLICIES[activePolicy].eyebrow}</p>
                <h2
                  id="policy-modal-title"
                  className="mt-1 text-lg font-medium text-atelier-black"
                >
                  {POLICIES[activePolicy].title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                aria-label="Cerrar"
                className="flex h-10 w-10 items-center justify-center text-atelier-charcoal transition-colors hover:bg-atelier-surface"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-6 text-atelier-muted">
              {POLICIES[activePolicy].paragraphs.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
