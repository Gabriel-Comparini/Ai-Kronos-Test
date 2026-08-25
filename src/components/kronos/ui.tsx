"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { cn } from "./utils";
import { IconAlert, IconCheck, IconChevronDown, IconSearch, IconX } from "./icons";

export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={16}
      height={16}
      className={cn("animate-spin", className)}
      aria-hidden
    >
      <circle
        cx="8"
        cy="8"
        r="6.5"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="1.6"
      />
      <path
        d="M14.5 8A6.5 6.5 0 0 0 8 1.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "pill";
type ButtonSize = "sm" | "md" | "lg";

const buttonBase =
  "inline-flex select-none items-center justify-center gap-2 rounded-md font-medium tracking-[-0.01em] whitespace-nowrap transition-[background-color,border-color,color,filter] duration-150 disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-acid-lime text-void hover:brightness-95 active:brightness-90 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]",
  secondary:
    "border border-graphite bg-transparent text-mist hover:border-smoke hover:bg-white/[0.03]",
  ghost: "bg-transparent text-fog hover:bg-white/[0.05] hover:text-paper",
  danger:
    "border border-coral-red/40 bg-transparent text-coral-red hover:bg-coral-red/10",
  pill: "rounded-full bg-paper text-void hover:bg-bone",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-7 px-2.5 text-caption",
  md: "h-9 px-3.5 text-[13px]",
  lg: "h-10 px-4 text-[14px]",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        buttonBase,
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: "default" | "danger";
}

export function IconButton({
  label,
  tone = "default",
  className,
  children,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={cn(
        "inline-flex size-7 items-center justify-center rounded-md text-fog transition-colors hover:bg-white/[0.06] hover:text-paper focus-visible:outline-none",
        tone === "danger" && "hover:bg-coral-red/10 hover:text-coral-red",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

const controlClass =
  "w-full rounded-md border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-[14px] text-paper placeholder:text-ash transition-colors hover:border-white/[0.14] focus:border-mist focus:ring-1 focus:ring-mist/30 disabled:opacity-40";

export function Input({
  className,
  invalid,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      className={cn(
        controlClass,
        invalid && "border-coral-red/60 focus:border-coral-red focus:ring-coral-red/30",
        className,
      )}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
}

export function Select({
  className,
  invalid,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <span className="relative block">
      <select
        className={cn(
          controlClass,
          "appearance-none pr-9",
          invalid &&
            "border-coral-red/60 focus:border-coral-red focus:ring-coral-red/30",
          className,
        )}
        aria-invalid={invalid || undefined}
        {...rest}
      >
        {children}
      </select>
      <IconChevronDown
        width={14}
        height={14}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-fog"
      />
    </span>
  );
}

interface FormControlRenderIds {
  fieldId: string;
  descId: string;
}

interface FormControlProps {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: (ids: FormControlRenderIds) => ReactNode;
}

export function FormControl({
  label,
  hint,
  error,
  required,
  children,
}: FormControlProps) {
  const rawId = useId();
  const fieldId = `f-${rawId}`;
  const descId = `d-${rawId}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-[13px] text-paper">
        {label}
        {required && (
          <span className="ml-1 text-fog" aria-hidden>
            *
          </span>
        )}
      </label>
      {children({ fieldId, descId })}
      {(error || hint) && (
        <p
          id={descId}
          role={error ? "alert" : undefined}
          className={cn("text-caption", error ? "text-coral-red" : "text-ash")}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-xl bg-carbon p-6 shadow-card",
        className,
      )}
    >
      {children}
    </div>
  );
}

type BadgeTone = "neutral" | "green" | "red" | "violet" | "lime";

const badgeTones: Record<BadgeTone, { wash: string; dot: string }> = {
  neutral: { wash: "bg-white/[0.05]", dot: "bg-fog" },
  green: { wash: "bg-pulse-green/10", dot: "bg-pulse-green" },
  red: { wash: "bg-coral-red/10", dot: "bg-coral-red" },
  violet: { wash: "bg-iris-violet/15", dot: "bg-iris-violet" },
  lime: { wash: "bg-acid-lime/10", dot: "bg-acid-lime" },
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  const t = badgeTones[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[4px] px-1.5 py-1 text-caption leading-none text-mist",
        t.wash,
        className,
      )}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", t.dot)} aria-hidden />
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-white/[0.05]", className)}
      aria-hidden
    />
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="max-w-xl">
        <h1 className="text-subheading font-medium text-paper">{title}</h1>
        {description && (
          <p className="mt-1.5 text-body-sm text-fog">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      {icon && (
        <span
          className="mb-1 flex size-11 items-center justify-center rounded-full border border-graphite text-fog [&_svg]:size-5"
          aria-hidden
        >
          {icon}
        </span>
      )}
      <p className="font-medium text-paper">{title}</p>
      <p className="max-w-sm text-body-sm text-fog">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  description = "Não foi possível carregar os dados. Tente novamente.",
  onRetry,
}: {
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-xl bg-coral-red/[0.07] p-6 shadow-card"
    >
      <span className="flex items-center gap-2 font-medium text-paper">
        <IconAlert className="text-coral-red" />
        Algo deu errado
      </span>
      <p className="max-w-md text-body-sm text-mist">{description}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Tentar novamente
        </Button>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.documentElement.style.overflow = "hidden";
    const timer = window.setTimeout(() => {
      panel
        ?.querySelector<HTMLElement>("input, select, textarea, button")
        ?.focus();
    }, 0);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.documentElement.style.overflow = "";
      window.clearTimeout(timer);
      previouslyFocused?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <div
        className="absolute inset-0 bg-black/70"
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-md rounded-xl bg-carbon p-6 shadow-elevated hairline"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-[16px] font-medium text-paper">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-caption text-fog">{description}</p>
            )}
          </div>
          <IconButton label="Fechar" onClick={onClose}>
            <IconX />
          </IconButton>
        </div>
        {children}
        {footer && (
          <div className="mt-6 flex justify-end gap-2">{footer}</div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Excluir",
  loading,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
          <Button variant="danger" loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-body-sm text-mist">{message}</p>
    </Modal>
  );
}

type ToastTone = "info" | "success" | "error";

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
}

const ToastContext = createContext<{
  push: (toast: { tone: ToastTone; title: string; description?: string }) => void;
} | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const push = useCallback(
    (toast: { tone: ToastTone; title: string; description?: string }) => {
      counter.current += 1;
      const id = counter.current;
      setToasts((prev) => [...prev.slice(-2), { id, ...toast }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[min(340px,calc(100vw-2rem))] flex-col gap-2"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === "error" ? "alert" : "status"}
            className="pointer-events-auto flex items-start gap-2.5 rounded-lg bg-obsidian p-3 shadow-elevated hairline"
          >
            <span
              className={cn(
                "mt-0.5 shrink-0",
                toast.tone === "success" && "text-pulse-green",
                toast.tone === "error" && "text-coral-red",
                toast.tone === "info" && "text-fog",
              )}
              aria-hidden
            >
              {toast.tone === "success" ? <IconCheck /> : <IconAlert />}
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-paper">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-caption text-fog">
                  {toast.description}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast precisa de ToastProvider");
  return ctx;
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label: string;
}) {
  return (
    <div className="relative w-full max-w-xs">
      <IconSearch
        width={14}
        height={14}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ash"
      />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(controlClass, "h-9 py-0 pl-9 text-[13px]")}
      />
    </div>
  );
}
