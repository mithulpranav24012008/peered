"use client";

import { AnimatePresence, motion, useDragControls, type PanInfo } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./icon";

/** Where a flick would come to rest (Apple's scroll deceleration), so a quick short swipe also closes. */
const project = (velocity: number, rate = 0.99) => ((velocity / 1000) * rate) / (1 - rate);

/** A bottom sheet: it follows the finger, resists upwards, and leaves the way it came. */
export function Sheet({ open, onClose, title, closeLabel, children }: { open: boolean; onClose: () => void; title: string; closeLabel: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const drag = useDragControls();

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);

  // Following a link in the sheet hides this page before the closing animation ends, and Next.js keeps the hidden
  // page. A dialog left open there still blocks every tap on the new page, so close it when the page goes away.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const d = dialog.current;
    return () => {
      d?.close();
      close.current(); // or the menu would be open again on return
    };
  }, []);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const height = panel.current?.offsetHeight ?? 400;
    if (info.offset.y + project(info.velocity.y) > height / 2) onClose();
  };

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className="sheet-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <AnimatePresence onExitComplete={() => dialog.current?.close()}>
        {open && (
          <motion.div key="scrim" className="absolute inset-0" style={{ background: "var(--scrim)" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} aria-hidden />
        )}
        {open && (
          <motion.div
            key="panel"
            ref={panel}
            className="absolute inset-x-0 bottom-0 mx-auto max-h-[88dvh] max-w-xl overflow-y-auto rounded-t-[28px] bg-card px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-text"
            style={{ boxShadow: "var(--float)" }}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", bounce: 0, duration: 0.42 }}
            drag="y"
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.06, bottom: 1 }}
            onDragEnd={onDragEnd}
          >
            <div className="sticky top-0 -mx-5 touch-none bg-card px-5 pb-2 pt-2.5" onPointerDown={(e) => drag.start(e)}>
              <span className="mx-auto mb-3 block h-1.5 w-10 rounded-full bg-fill-strong" aria-hidden />
              <div className="flex items-center justify-between gap-3">
                <h2 className="title-md">{title}</h2>
                <button type="button" onClick={onClose} onPointerDown={(e) => e.stopPropagation()} aria-label={closeLabel} className="btn btn-gray h-10 min-h-10 w-10 p-0">
                  <Icon name="close" size={16} />
                </button>
              </div>
            </div>
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </dialog>
  );
}
