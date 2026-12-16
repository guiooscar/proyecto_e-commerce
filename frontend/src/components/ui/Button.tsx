import { Check, Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";

export type ButtonVariant = "primary" | "secondary" | "tertiary" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

interface BaseButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
}

export interface ButtonProps
  extends BaseButtonProps,
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className"> {
  loading?: boolean;
  loadingText?: string;
  success?: boolean;
  successText?: string;
}

export interface LinkButtonProps
  extends BaseButtonProps,
    Omit<LinkProps, "children" | "className"> {}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "border border-atelier-black bg-atelier-black text-atelier-white hover:border-atelier-charcoal hover:bg-atelier-charcoal",
  secondary:
    "border border-atelier-black bg-transparent text-atelier-black hover:bg-atelier-black hover:text-atelier-white",
  tertiary:
    "border border-transparent bg-transparent text-atelier-muted hover:text-atelier-black hover:underline hover:underline-offset-4",
  danger:
    "border border-atelier-error-border bg-transparent text-atelier-error-text hover:border-atelier-error-text hover:bg-atelier-error-bg",
};

const SIZE_CLASSES: Record<ButtonSize, Record<ButtonVariant, string>> = {
  sm: {
    primary: "min-h-9 px-4 py-2 text-[11px] tracking-[0.15em]",
    secondary: "min-h-9 px-4 py-2 text-[11px] tracking-[0.15em]",
    tertiary: "min-h-8 px-1 py-1 text-[11px] tracking-[0.14em]",
    danger: "min-h-9 px-3.5 py-1.5 text-[11px] tracking-[0.14em]",
  },
  md: {
    primary: "min-h-11 px-6 py-2.5 text-xs tracking-[0.16em]",
    secondary: "min-h-11 px-6 py-2.5 text-xs tracking-[0.16em]",
    tertiary: "min-h-9 px-1.5 py-1 text-xs tracking-[0.14em]",
    danger: "min-h-10 px-4 py-2 text-xs tracking-[0.14em]",
  },
  lg: {
    primary: "min-h-12 px-7 py-3 text-xs tracking-[0.18em]",
    secondary: "min-h-12 px-7 py-3 text-xs tracking-[0.18em]",
    tertiary: "min-h-10 px-2 py-1.5 text-xs tracking-[0.14em]",
    danger: "min-h-11 px-5 py-2.5 text-xs tracking-[0.14em]",
  },
};

function getButtonClasses(
  variant: ButtonVariant,
  size: ButtonSize,
  fullWidth: boolean,
  className: string,
): string {
  const base =
    "atelier-cta inline-flex items-center justify-center gap-2 font-medium uppercase select-none transition-[background-color,border-color,color,transform,opacity] duration-200 ease-out active:scale-[0.985] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40";
  return [
    base,
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size][variant],
    fullWidth ? "w-full" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * Componente CTA reutilizable de ATELIER con estados de carga, éxito y microinteracción de presión.
 */
export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  loading = false,
  loadingText,
  success = false,
  successText,
  disabled,
  type = "button",
  className = "",
  children,
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={getButtonClasses(variant, size, fullWidth, className)}
      {...rest}
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          <span>{loadingText ?? children}</span>
        </>
      ) : success ? (
        <>
          <Check className="h-4 w-4 shrink-0" />
          <span>{successText ?? children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

/**
 * Variante de CTA para navegación con React Router Link.
 */
export function LinkButton({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className = "",
  children,
  ...rest
}: LinkButtonProps) {
  return (
    <Link
      className={getButtonClasses(variant, size, fullWidth, className)}
      {...rest}
    >
      {children}
    </Link>
  );
}
