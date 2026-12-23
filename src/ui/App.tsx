import { useEffect, useRef } from 'preact/hooks';
import { Dialogs } from './Dialogs.tsx';
import { GameScreen } from './GameScreen.tsx';
import { MenuScreen } from './MenuScreen.tsx';
import { useServices } from './context.ts';

export function App() {
  const { controller, host } = useServices();
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => host.mount(canvas.current!), [host]);

  return (
    <>
      <canvas ref={canvas} class="stage" hidden={host.status.value === 'flat'} aria-hidden="true" />
      {controller.game.value ? <GameScreen game={controller.game.value} /> : <MenuScreen />}
      <Dialogs />
      <p class="unseen" role="status">
        {controller.message.value}
      </p>
    </>
  );
}
