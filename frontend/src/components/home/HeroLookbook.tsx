import { useEffect, useState } from "react";
import { EDITORIAL_MEDIA } from "../../constants/editorialMedia";

const FRAME_DURATION_MS = 4500;

/**
 * Lookbook editorial animado para el Hero.
 * Combina crossfade suave entre escenas y movimiento Ken Burns continuo (transform + opacity),
 * respetando prefers-reduced-motion y permitiendo selección manual de escena.
 */
export function HeroLookbook() {
  const frames = EDITORIAL_MEDIA.heroLookbook;
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = () => setReducedMotion(media.matches);
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (reducedMotion || isPaused) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % frames.length);
    }, FRAME_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [frames.length, isPaused, reducedMotion]);

  const activeFrame = frames[activeIndex];

  return (
    <div
      className="group relative aspect-[4/3] w-full overflow-hidden bg-atelier-border sm:aspect-[16/11] lg:aspect-[6/5]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      aria-roledescription="carrusel editorial"
      aria-label="Lookbook editorial ATELIER"
    >
      {frames.map((frame, index) => {
        const isActive = index === activeIndex;
        const isFirst = index === 0;
        return (
          <img
            key={frame.url}
            src={frame.url}
            alt={frame.alt}
            loading={isFirst ? "eager" : "lazy"}
            fetchPriority={isFirst ? "high" : "auto"}
            decoding={isFirst ? "sync" : "async"}
            aria-hidden={!isActive}
            className={`absolute inset-0 h-full w-full object-cover ${
              frame.objectPosition ?? "object-center"
            } transition-opacity duration-700 ease-out ${
              isActive ? "z-10 opacity-100" : "z-0 opacity-0"
            } ${isActive && !reducedMotion ? "atelier-ken-burns" : ""}`}
          />
        );
      })}

      {/* Gradiente sutil inferior para legibilidad de controles */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-28 bg-gradient-to-t from-atelier-black/55 via-atelier-black/20 to-transparent"
      />

      {/* Etiqueta superior minimalista */}
      <div className="pointer-events-none absolute top-4 left-4 z-20 flex items-center gap-2 border border-atelier-white/25 bg-atelier-black/55 px-3 py-1.5 backdrop-blur-xs">
        <span
          className={`h-1.5 w-1.5 rounded-full bg-atelier-white ${
            reducedMotion || isPaused ? "opacity-70" : "atelier-pulse-soft"
          }`}
        />
        <span className="text-[10px] font-medium tracking-[0.2em] text-atelier-white uppercase">
          Lookbook · ATELIER
        </span>
      </div>

      {/* Barra inferior de progreso y selector de escenas */}
      <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2.5 px-4 pb-4 sm:px-6 sm:pb-5">
        <div className="flex items-center justify-between text-[11px] font-medium tracking-[0.16em] text-atelier-white uppercase">
          <span>
            {String(activeIndex + 1).padStart(2, "0")} / {String(frames.length).padStart(2, "0")} ·{" "}
            {activeFrame.caption}
          </span>
          <span className="hidden text-atelier-white/75 sm:inline">
            {isPaused ? "Pausado" : "Colección 2026"}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2" role="tablist" aria-label="Escenas del lookbook">
          {frames.map((frame, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={frame.caption}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Ver escena ${index + 1}: ${frame.caption}`}
                onClick={() => setActiveIndex(index)}
                className="group/tab relative flex h-4 items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-atelier-white"
              >
                <span className="h-[2px] w-full overflow-hidden bg-atelier-white/35">
                  <span
                    key={isActive ? `progress-${activeIndex}-${isPaused}` : `idle-${index}`}
                    className={`block h-full bg-atelier-white transition-all duration-300 ${
                      isActive
                        ? reducedMotion || isPaused
                          ? "w-full"
                          : "atelier-lookbook-progress w-full"
                        : index < activeIndex
                          ? "w-full opacity-75"
                          : "w-0"
                    }`}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
