import { toast as sonner, type ExternalToast } from 'sonner'

interface ActionToastOptions extends Omit<ExternalToast, 'action'> {
  /** Adds a button ("Undo", "Study now"). Toasts with an action stay 5 s. */
  action?: { label: string; onClick: () => void }
}

function withAction(options?: ActionToastOptions): ExternalToast | undefined {
  if (!options?.action) return options as ExternalToast | undefined
  return {
    duration: 5000,
    ...options,
    action: { label: options.action.label, onClick: options.action.onClick },
  }
}

/** `toast.success('Card added')`, `toast.error(msg)`, `toast.info(msg, { action: { label, onClick } })`. */
export const toast = {
  success: (message: string, options?: ActionToastOptions) =>
    sonner.success(message, withAction(options)),
  error: (message: string, options?: ActionToastOptions) =>
    sonner.error(message, withAction(options)),
  info: (message: string, options?: ActionToastOptions) =>
    sonner.info(message, withAction(options)),
  dismiss: (id?: string | number) => sonner.dismiss(id),
}
