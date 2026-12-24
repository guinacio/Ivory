import { useId } from 'preact/hooks';
import { LANGUAGES, wordsFor } from '../i18n/index.ts';
import { useServices, useWords } from './context.ts';

/**
 * One button per language, each named in its own language, so a player who cannot read
 * the one shown still finds theirs. The pressed one is the language shown.
 * `row` lays it out as a line of the settings, with its name on the left.
 */
export function LanguageSwitch({ row = false }: { row?: boolean }) {
  const { controller } = useServices();
  const t = useWords();
  const label = useId();
  const current = controller.language.value;
  const buttons = (
    <div class="language" role="group" {...(row ? { 'aria-labelledby': label } : { 'aria-label': t.languageSwitch.label })}>
      {LANGUAGES.map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          class="plain"
          aria-pressed={language === current}
          onClick={() => controller.setLanguage(language)}
        >
          {wordsFor(language).name}
        </button>
      ))}
    </div>
  );
  if (!row) return buttons;
  return (
    <div class="switch">
      <span id={label}>{t.languageSwitch.label}</span>
      {buttons}
    </div>
  );
}
