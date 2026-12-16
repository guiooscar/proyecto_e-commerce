import type { CSSProperties, ReactNode } from "react";
import { MOTION_DURATION, MOTION_EASING } from "../../constants/motion";
import { useInViewOnce } from "../../hooks/useInViewOnce";

type RevealVariant = "fade-up" | "fade";

interface RevealProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
  variant?: RevealVariant;
  immediate?: boolean;
}

/**
 * Contenedor de aparición progresiva controlada (se ejecuta una sola vez).
 * Prioriza transform y opacity; desactiva desplazamientos con prefers-reduced-motion.
 */
export function Reveal({
  children,
  className = "",
  delayMs = 0,
  variant = "fade-up",
  immediate = false,
}: RevealProps) {
  const { ref, isVisible } = useInViewOnce<HTMLDivElement>();
  const visible = immediate || isVisible;

  const style: CSSProperties = {
    transitionProperty: "opacity, transform",
    transitionDuration: `${MOTION_DURATION.reveal}ms`,
    transitionTimingFunction: MOTION_EASING.editorial,
    transitionDelay: `${delayMs}ms`,
  };

  const hiddenClass =
    variant === "fade-up" ? "opacity-0 translate-y-3" : "opacity-0";

  return (
    <div
      ref={immediate ? undefined : ref}
      style={style}
      className={`atelier-reveal ${visible ? "opacity-100 translate-y-0" : hiddenClass} ${className}`}
    >
      {children}
    </div>
  );
}
