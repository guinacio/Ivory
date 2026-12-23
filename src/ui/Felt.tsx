import type { ComponentChildren } from 'preact';
import { useServices } from './context.ts';

/** The open part of the table. The 3D view keeps the dice inside it. */
export function Felt({ children }: { children?: ComponentChildren }) {
  const { host } = useServices();
  return (
    <div class="felt" ref={host.setFelt}>
      {children}
    </div>
  );
}
