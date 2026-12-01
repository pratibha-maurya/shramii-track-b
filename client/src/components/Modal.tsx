import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** 'alertdialog' for yes/no questions, 'dialog' otherwise. */
  role?: 'dialog' | 'alertdialog';
}

/**
 * Accessible pop-up: Escape or a click on the dark backdrop closes it, focus moves into it
 * when it opens and back to whatever was focused before when it closes.
 */
export function Modal({ title, onClose, children, role = 'dialog' }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Kept in a ref so the set-up effect below runs once, even though callers pass a new function each render.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden'; // stop the page behind from scrolling
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previouslyFocused?.focus();
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[1200] flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-xl outline-none sm:max-w-md sm:rounded-3xl"
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
