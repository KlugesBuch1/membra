import type { ReactNode } from "react";
import { Sheet } from "./Sheet";

export function ConfirmSheet({
  open,
  title,
  eyebrow,
  children,
  confirmLabel,
  closeLabel = "Cancel",
  danger = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  eyebrow?: string;
  children: ReactNode;
  confirmLabel: string;
  closeLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={open}
      title={title}
      eyebrow={eyebrow}
      onClose={onClose}
      footer={
        <div className="sheet-action sheet-action--split">
          <button type="button" className="button button--ghost" onClick={onClose}>
            {closeLabel}
          </button>
          <button
            type="button"
            className={danger ? "button button--danger" : "button button--accent"}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      <div className="confirm-sheet">{children}</div>
    </Sheet>
  );
}
