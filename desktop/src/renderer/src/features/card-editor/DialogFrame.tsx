import { DialogContent, DialogPanel, type DialogContentProps } from '@/components/ui'

/**
 * Where a dialog's visual sits: a real Radix dialog (`dialog`, inside `<Dialog>`) or the bare
 * panel the state boards draw (`panel`). Views take this prop so boards show the exact visual.
 */
export type DialogFrameKind = 'dialog' | 'panel'

export function DialogFrame({ kind, ...props }: DialogContentProps & { kind: DialogFrameKind }) {
  return kind === 'panel' ? <DialogPanel {...props} /> : <DialogContent {...props} />
}
