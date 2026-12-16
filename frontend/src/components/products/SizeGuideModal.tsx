import { X } from "lucide-react";
import { useEffect, useRef } from "react";

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SIZE_ROWS = [
  { size: "XS", chest: "82 – 86", waist: "64 – 68", hip: "88 – 92" },
  { size: "S", chest: "86 – 90", waist: "68 – 72", hip: "92 – 96" },
  { size: "M", chest: "90 – 96", waist: "72 – 78", hip: "96 – 102" },
  { size: "L", chest: "96 – 102", waist: "78 – 84", hip: "102 – 108" },
  { size: "XL", chest: "102 – 108", waist: "84 – 90", hip: "108 – 114" },
  { size: "XXL", chest: "108 – 114", waist: "90 – 96", hip: "114 – 120" },
];

export function SizeGuideModal({ isOpen, onClose }: SizeGuideModalProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-guide-title"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar guía de tallas"
        className="fixed inset-0 bg-atelier-black/50"
      />

      <div className="relative z-10 w-full max-w-lg border border-atelier-border bg-atelier-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-atelier-border pb-4">
          <div>
            <p className="atelier-eyebrow">Referencia de medidas</p>
            <h2
              id="size-guide-title"
              className="mt-1 text-lg font-medium text-atelier-black"
            >
              Guía de tallas (cm)
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía de tallas"
            className="flex h-10 w-10 items-center justify-center text-atelier-charcoal transition-colors hover:bg-atelier-surface"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-4 text-xs leading-6 text-atelier-muted">
          Medidas corporales aproximadas en centímetros. Si te encuentras entre dos tallas,
          recomendamos elegir la superior para un calce más relajado.
        </p>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-atelier-border text-[11px] font-medium tracking-[0.14em] text-atelier-muted uppercase">
                <th className="py-2.5 pr-3">Talla</th>
                <th className="py-2.5 px-3">Pecho</th>
                <th className="py-2.5 px-3">Cintura</th>
                <th className="py-2.5 pl-3">Cadera</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-atelier-border tabular-nums text-atelier-black">
              {SIZE_ROWS.map((row) => (
                <tr key={row.size}>
                  <td className="py-2.5 pr-3 font-medium">{row.size}</td>
                  <td className="py-2.5 px-3 text-atelier-charcoal">{row.chest}</td>
                  <td className="py-2.5 px-3 text-atelier-charcoal">{row.waist}</td>
                  <td className="py-2.5 pl-3 text-atelier-charcoal">{row.hip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-5 border-t border-atelier-border pt-4 text-[11px] text-atelier-muted">
          Para prendas etiquetadas como <strong className="font-medium text-atelier-black">UNICA</strong>, el diseño posee silueta adaptable estándar.
        </p>
      </div>
    </div>
  );
}
