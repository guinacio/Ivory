import { TABLE_BASE64 } from './table.generated.ts';

let table: Float32Array | null = null;

/** The solved game, built by `npm run table`. */
export function strategyTable(): Float32Array {
  if (!table) {
    const text = atob(TABLE_BASE64);
    const bytes = Uint8Array.from(text, (char) => char.charCodeAt(0));
    table = new Float32Array(bytes.buffer);
  }
  return table;
}
