import React, { useEffect } from "react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  warningTag?: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Stark Z.A.T.O. confirmation modal inspired by gui/overlay/confirm.png + gui/frame.png.
 * Pure solid box, 1px sharp border, flat scrim backdrop (no blur, no radius).
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  warningTag = "WARNING // 不可逆操作警告",
  description,
  confirmLabel = "确认删除 / YES",
  cancelLabel = "取消 / NO",
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="zato-confirm-title"
      className="zato-backdrop-fade fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--z-scrim)" }}
    >
      <div className="zato-frame zato-modal-snap w-full max-w-lg bg-[var(--z-bg)]">
        {/* Top Warning Header Strip */}
        <div
          className={`font-zato-mono flex items-center justify-between border-b px-4 py-2 text-xs font-bold tracking-[0.12em] ${
            danger
              ? "border-[var(--z-red)] bg-[var(--z-red)] text-[var(--z-red-ink)]"
              : "border-[var(--z-gold)] bg-[var(--z-gold)] text-[var(--z-gold-ink)]"
          }`}
        >
          <span>[ {warningTag} ]</span>
          <span>ESC</span>
        </div>

        {/* Body */}
        <div className="px-6 py-6">
          <h2
            id="zato-confirm-title"
            className="font-zato-body m-0 text-xl font-bold text-[var(--z-ink-strong)]"
          >
            {title}
          </h2>
          <div className="font-zato-body mt-4 border-l-2 border-[var(--z-red)] bg-[var(--z-surface)] px-4 py-3 text-sm leading-relaxed text-[var(--z-ink)]">
            {description}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 border-t border-[var(--z-border-dim)] bg-[var(--z-surface)] px-6 py-4">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="zato-btn"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={danger ? "zato-btn zato-btn-danger-solid" : "zato-btn zato-btn-gold"}
          >
            {busy ? "处理中..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
