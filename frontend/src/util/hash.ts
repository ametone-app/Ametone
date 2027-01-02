/** FNV-1a of a text (its UTF-16 units) or of bytes, as a whole number. Ids, file names and orders already stored on devices
 *  are made with it: it never changes (tests/stored-names-check.mjs). */
export function fnv1a(s: string | Uint8Array): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ (typeof s === "string" ? s.charCodeAt(i) : s[i]!), 0x01000193);
  return h >>> 0;
}

/** The same as short text, base 36. */
export const shortHash = (s: string) => fnv1a(s).toString(36);

/** One more round over a hash, for an order that looks random. */
export const mixed = (h: number) => {
  const x = Math.imul(h ^ (h >>> 15), 2246822507);
  return (x ^ (x >>> 13)) >>> 0;
};
