import type { Language } from '../storage/index.ts';

/**
 * The forms of a phrase that holds a number, chosen by the language's own plural rules.
 * `#` stands for the number, written the way the language writes it.
 * `none` is used for exactly 0 when the language would otherwise say it oddly
 * (Portuguese rules put 0 with 1, but "0 pontos" reads better than "0 ponto").
 */
export type Forms = { readonly other: string; readonly none?: string } & Partial<
  Readonly<Record<Intl.LDMLPluralRule, string>>
>;

/** Numbers, plurals, lists and dates, each by the rules of one language. */
export interface Format {
  readonly language: Language;
  number(n: number): string;
  /** "1 point", "2 points"; "1 ponto", "2 pontos". */
  count(n: number, forms: Forms): string;
  /** "1st", "2nd"; "1º", "2º". */
  ordinal(n: number, forms: Forms): string;
  /** "one, two and five"; "um, dois e cinco". */
  list(items: readonly string[]): string;
  /** A local date such as 2026-12-23T18:05, as "23 Dec 2026" or "23 de dez. de 2026". */
  date(timestamp: string): string;
}

export function createFormat(language: Language): Format {
  const numbers = new Intl.NumberFormat(language, { maximumFractionDigits: 0 });
  const cardinal = new Intl.PluralRules(language);
  const ordinals = new Intl.PluralRules(language, { type: 'ordinal' });
  const lists = new Intl.ListFormat(language, { type: 'conjunction', style: 'long' });
  const dates = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', year: 'numeric' });
  const fill = (n: number, form: string) => form.replaceAll('#', numbers.format(n));
  const pick = (n: number, forms: Forms, rule: Intl.LDMLPluralRule) =>
    fill(n, (n === 0 ? forms.none : undefined) ?? forms[rule] ?? forms.other);

  return {
    language,
    number: (n) => numbers.format(n),
    count: (n, forms) => pick(n, forms, cardinal.select(n)),
    ordinal: (n, forms) => pick(n, forms, ordinals.select(n)),
    list: (items) => lists.format(items),
    date(timestamp) {
      const [year, month, day] = timestamp.slice(0, 10).split('-').map(Number);
      return dates.format(new Date(year!, month! - 1, day!));
    },
  };
}
