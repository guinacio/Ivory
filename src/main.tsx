import { signal } from '@preact/signals';
import { render } from 'preact';
import { createController } from './app/controller.ts';
import { createSounds } from './audio/sounds.ts';
import type { Seed } from './engine/index.ts';
import { detectLanguage } from './i18n/index.ts';
import { browserStore } from './storage/index.ts';
import './theme/club.css';
import { App } from './ui/App.tsx';
import { ServicesContext } from './ui/context.ts';
import { createStageHost } from './ui/stageHost.ts';

const sounds = createSounds();
// iPhones only accept the end of a touch as a reason to start sound.
for (const type of ['pointerdown', 'pointerup', 'click', 'keydown']) window.addEventListener(type, sounds.unlock);

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const systemReducedMotion = signal(motionQuery.matches);
motionQuery.addEventListener('change', () => (systemReducedMotion.value = motionQuery.matches));

// Followed until the player picks a language.
const browserLanguages = () => (navigator.languages?.length ? navigator.languages : [navigator.language]);
const systemLanguage = signal(detectLanguage(browserLanguages()));
window.addEventListener('languagechange', () => (systemLanguage.value = detectLanguage(browserLanguages())));

const controller = createController({
  store: browserStore(),
  sounds,
  systemReducedMotion,
  systemLanguage,
  newSeed: () => Array.from(crypto.getRandomValues(new Uint32Array(4))) as unknown as Seed,
  now: () => new Date(),
  wait: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
});
controller.settings.subscribe(({ volume, muted }) => sounds.setVolume(volume, muted));
controller.reducedMotion.subscribe((reduced) => {
  document.documentElement.dataset.motion = reduced ? 'less' : 'full';
});
// The page's own language, title and description follow the language shown.
controller.words.subscribe((words) => {
  document.documentElement.lang = words.language;
  document.title = words.document.title;
  document.querySelector('meta[name="description"]')?.setAttribute('content', words.document.description);
});

// Another tab may have finished the saved game or added a score.
window.addEventListener('storage', controller.refresh);

const host = createStageHost(controller, sounds.knock);
render(
  <ServicesContext.Provider value={{ controller, host }}>
    <App />
  </ServicesContext.Provider>,
  document.getElementById('app')!,
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => undefined);
}
