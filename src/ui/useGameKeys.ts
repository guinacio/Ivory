import { useEffect } from 'preact/hooks';
import type { Controller } from '../app/controller.ts';
import { openDialog } from './context.ts';

/**
 * Space rolls, 1 to 5 hold, arrows move through the open scores, Enter takes one.
 * Space on a toolbar button still presses that button.
 */
export function useGameKeys(controller: Controller) {
  useEffect(() => {
    const busy = (event: KeyboardEvent) =>
      openDialog.value !== null ||
      document.querySelector('dialog[open]') !== null ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey;
    const inTools = (event: KeyboardEvent) =>
      event.target instanceof Element && event.target.closest('.tools') !== null;

    const down = (event: KeyboardEvent) => {
      if (busy(event)) return;
      if (event.key === ' ' && !inTools(event)) {
        event.preventDefault();
        if (!event.repeat) controller.roll();
      } else if (/^[1-5]$/.test(event.key)) {
        if (!event.repeat) controller.toggleHold(Number(event.key) - 1);
      } else if (event.key.startsWith('Arrow')) {
        const open = [...document.querySelectorAll<HTMLButtonElement>('.take')];
        if (open.length === 0) return;
        event.preventDefault();
        const at = open.indexOf(document.activeElement as HTMLButtonElement);
        const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
        const best = open.findIndex((button) => button.closest('.best'));
        const next = at < 0 ? Math.max(best, 0) : (at + step + open.length) % open.length;
        open[next]!.focus();
      } else if (event.key.toLowerCase() === 'm') {
        controller.changeSettings({ muted: !controller.settings.value.muted });
      } else if (event.key === '?') {
        event.preventDefault();
        openDialog.value = 'rules';
      }
    };
    // Some browsers press a focused button when Space is released.
    const up = (event: KeyboardEvent) => {
      if (event.key === ' ' && !busy(event) && !inTools(event)) event.preventDefault();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [controller]);
}
