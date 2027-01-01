// What people type as a name: every language and sign stays, only signs nobody can see, endless length and towers of
// accents go. The server's twin is `backend/ametone/names.py`.

/** The longest name; fields stop there (`maxLength`). */
export const LONGEST = 300;

// Signs that turn the writing direction of what follows, end a line, or take no room. The joiners (U+200C, U+200D) stay:
// Persian, Hindi and emoji need them.
// eslint-disable-next-line no-control-regex -- control signs are what it looks for
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]+/g;
const BREAK = /[\t\n\v\f\r\u0085\u2028\u2029]+/g;
/** More than four marks on one letter: no language has them, and they run over the lines above and below. */
const TOWER = /(\p{M}{4})\p{M}+/gu;
// eslint-disable-next-line no-control-regex -- as above
const ODD = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]|\p{M}{5}/u;

export const plain = (text: string) => (ODD.test(text) ? text.replace(BREAK, " ").replace(HIDDEN, "").replace(TOWER, "$1").trim() : text);

/** A name as it is kept; one that stays as it was is left alone, also a longer one from a file. */
export const tidy = (text: string, before?: string | null) => {
  if (text === before) return text;
  const all = [...plain(text).trim()];
  return all.length > LONGEST ? all.slice(0, LONGEST).join("").trim() : all.join("");
};

/** The same for a list of names; what is empty afterwards goes. */
export const tidyAll = (values: string[], before: string[] = []) => values.map((v) => (before.includes(v) ? v : tidy(v))).filter((v) => v.trim());
