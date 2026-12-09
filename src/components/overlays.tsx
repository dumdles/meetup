"use client";
// Pop-ups: a sheet (slides up from the bottom on phones, a centred dialog on bigger
// screens), a confirm dialog to replace the browser's plain "OK / Cancel" box, and
// small toast messages. Built on Radix UI's Dialog for focus handling and Escape.
import { Dialog } from "radix-ui";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./ui";

// ---------- Sheet ----------

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  wide,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content className={`sheet${wide ? " wide" : ""}`} {...(description ? {} : { "aria-describedby": undefined })}>
          <div className="sheet-handle" aria-hidden="true" />
          <div className="sheet-head">
            <Dialog.Title className="sheet-title">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="btn icon-btn quiet" aria-label="Close">
                <Icon name="close" />
              </button>
            </Dialog.Close>
          </div>
          {description && <Dialog.Description className="muted small sheet-desc">{description}</Dialog.Description>}
          <div className="sheet-body">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ---------- Confirm ----------

type ConfirmOptions = {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};

const ConfirmContext = createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => false);

/** `const confirm = useConfirm(); if (await confirm({ title: "Delete?" })) …` */
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  // Kept after closing so the dialog still has its words while it animates out.
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const confirm = useCallback((o: ConfirmOptions) => {
    resolver.current?.(false);
    setOpts(o);
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  function finish(ok: boolean) {
    resolver.current?.(ok);
    resolver.current = null;
    setOpen(false);
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog.Root open={open} onOpenChange={(o) => !o && finish(false)}>
        <Dialog.Portal>
          <Dialog.Overlay className="sheet-overlay" />
          <Dialog.Content className="sheet confirm" role="alertdialog" {...(opts?.message ? {} : { "aria-describedby": undefined })}>
            <div className="sheet-handle" aria-hidden="true" />
            <Dialog.Title className="sheet-title">{opts?.title}</Dialog.Title>
            {opts?.message && <Dialog.Description className="muted">{opts.message}</Dialog.Description>}
            <div className="confirm-actions">
              <button type="button" className="btn" onClick={() => finish(false)}>
                {opts?.cancelLabel ?? "Cancel"}
              </button>
              <button type="button" className={`btn ${opts?.danger ? "danger-solid" : "primary"}`} onClick={() => finish(true)} autoFocus>
                {opts?.confirmLabel ?? "OK"}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </ConfirmContext.Provider>
  );
}

// ---------- Toasts ----------

type Tone = "default" | "success" | "error";
type ToastItem = { id: number; text: string; tone: Tone; icon?: IconName; leaving?: boolean };
type ShowToast = (text: string, opts?: { tone?: Tone; icon?: IconName }) => void;

const ToastContext = createContext<ShowToast>(() => {});

/** `const toast = useToast(); toast("Link copied", { tone: "success" })` */
export const useToast = () => useContext(ToastContext);

let nextToastId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const show = useCallback<ShowToast>((text, opts = {}) => {
    const id = nextToastId++;
    setToasts((t) => [...t.slice(-2), { id, text, tone: opts.tone ?? "default", icon: opts.icon }]);
    setTimeout(() => setToasts((t) => t.map((x) => (x.id === id ? { ...x, leaving: true } : x))), 2800);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3100);
  }, []);
  const icons: Record<Tone, IconName | undefined> = { default: undefined, success: "check", error: "alert" };
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => {
          const icon = t.icon ?? icons[t.tone];
          return (
            <div key={t.id} className={`toast ${t.tone}${t.leaving ? " leaving" : ""}`}>
              {icon && (
                <span className="toast-icon">
                  <Icon name={icon} size={16} stroke={2.8} />
                </span>
              )}
              {t.text}
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
