import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, X } from "lucide-react";

type SheetProps = {
  open: boolean;
  title: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  onBack?: () => void;
  full?: boolean;
  className?: string;
  scrollKey?: string | number;
};

const focusableSelector =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Sheet({
  open,
  title,
  eyebrow,
  children,
  footer,
  onClose,
  onBack,
  full = false,
  className = "",
  scrollKey,
}: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const titleId = useId();

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.documentElement.style.overflow;
    const previousBodyOverflow = document.body.style.overflow;
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.getElementById("root")?.setAttribute("inert", "");

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (element) => element.offsetParent !== null,
      );
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.documentElement.style.overflow = previousOverflow;
      document.body.style.overflow = previousBodyOverflow;
      document.getElementById("root")?.removeAttribute("inert");
      active?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      bodyRef.current?.scrollTo({ top: 0 });
      const initial = panelRef.current?.querySelector<HTMLElement>("[data-autofocus]");
      const fallback = panelRef.current?.querySelector<HTMLElement>(focusableSelector);
      (initial ?? fallback)?.focus();
    }, 40);
    return () => window.clearTimeout(timer);
  }, [open, scrollKey]);

  if (!open) return null;

  return createPortal(
    <div
      className="sheet-layer"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={`sheet${full ? " sheet--full" : ""}${className ? ` ${className}` : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="sheet__head">
          {onBack ? (
            <button type="button" className="sheet__back" onClick={onBack} aria-label="Go back">
              <ArrowLeft size={19} aria-hidden="true" />
            </button>
          ) : (
            <span className="sheet__grip" aria-hidden="true" />
          )}
          <div className="sheet__heading">
            {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
            <h2 id={titleId}>{title}</h2>
          </div>
          <button type="button" className="sheet__close" onClick={onClose} aria-label="Close">
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        <div className="sheet__body" ref={bodyRef}>
          {children}
        </div>
        {footer ? <div className="sheet__footer">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
