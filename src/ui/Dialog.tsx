import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';
import { useWords } from './context.ts';

interface Props {
  title: string;
  onClose?: () => void;
  class?: string;
  children: ComponentChildren;
}

/** A modal panel. Without onClose it stays open until its own buttons are used. */
export function Dialog({ title, onClose, children, ...rest }: Props) {
  const element = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const t = useWords();
  useEffect(() => {
    const dialog = element.current!;
    const before = document.activeElement;
    dialog.showModal();
    // Browsers may close a dialog on a second Escape whatever the page says.
    const reopen = () => dialog.isConnected && !onClose && dialog.showModal();
    dialog.addEventListener('close', reopen);
    return () => {
      dialog.removeEventListener('close', reopen);
      dialog.close();
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={element}
      class={`panel ${rest.class ?? ''}`}
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      onClick={(event) => {
        if (event.target === element.current) onClose?.();
      }}
    >
      <div class="panel-body">
        <header>
          <h2 id={heading}>{title}</h2>
          {onClose && (
            <button type="button" class="plain" onClick={onClose}>
              {t.tools.close}
            </button>
          )}
        </header>
        {children}
      </div>
    </dialog>
  );
}
