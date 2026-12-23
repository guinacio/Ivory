import { useLayoutEffect } from 'preact/hooks';
import type { Controller } from '../app/controller.ts';
import { openDialog } from './context.ts';

/**
 * Space rolls, 1 to 5 hold a die counted from the left, arrows move through the open scores, Enter takes one.
 * Space on a focused button presses that button, as it does everywhere else.
 */
export function useGameKeys(controller: Controller) {
  // Before the first paint, so a key pressed as soon as the game shows is not lost.
  useLayoutEffect(() => {
    const busy = (event: KeyboardEvent) =>
      openDialog.value !== null ||
      document.querySelector('dialog[open]') !== null ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey;
    const onButton = (event: KeyboardEvent) =>
      event.target instanceof Element && event.target.closest('button') !== null;

    const down = (event: KeyboardEvent) => {
      if (busy(event)) return;
      if (event.key === ' ') {
        if (onButton(event)) return;
        event.preventDefault();
        if (!event.repeat) controller.roll();
      } else if (/^[1-5]$/.test(event.key)) {
        // The buttons are in screen order.
        if (!event.repeat) document.querySelectorAll<HTMLButtonElement>('.die')[Number(event.key) - 1]?.click();
      } else if (event.key.startsWith('Arrow')) {
        const open = [...document.querySelectorAll<HTMLButtonElement>('.take')];
        if (open.length === 0) return;
        event.preventDefault();
        const at = open.indexOf(document.activeElement as HTMLButtonElement);
        const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
        const next = at < 0 ? 0 : (at + step + open.length) % open.length;
        open[next]!.focus();
      } else if (event.key.toLowerCase() === 'm') {
        controller.changeSettings({ muted: !controller.settings.value.muted });
      } else if (event.key === '?') {
        event.preventDefault();
        openDialog.value = 'rules';
      }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [controller]);
}
