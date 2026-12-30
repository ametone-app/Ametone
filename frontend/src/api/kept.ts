// The few things that are secret (the server's sign-in, extra headers, sign-ins to be ended). The Android app keeps them
// encrypted with a key of the phone's Keystore (Kept.java), answered at once; a browser has only its own storage.
interface Native { get(pass: string, name: string): string | null; set(pass: string, name: string, text: string): boolean }

const app = () => {
  const w = globalThis as { AmetoneKept?: Native; ametoneKeptPass?: string };
  return w.AmetoneKept && w.ametoneKeptPass ? { store: w.AmetoneKept, pass: w.ametoneKeptPass } : null;
};

/** What is kept, or null. Something from before it was encrypted moves over once. */
export function getKept(name: string): string | null {
  const plain = localStorage.getItem(name), a = app();
  if (!a) return plain;
  if (plain === null) return a.store.get(a.pass, name) || null;
  if (a.store.set(a.pass, name, plain)) localStorage.removeItem(name);
  return plain;
}

/** Keep `text`; "" forgets it. When the Keystore refuses, the page's own storage has it. */
export function setKept(name: string, text: string) {
  const a = app();
  if (a?.store.set(a.pass, name, text) || !text) localStorage.removeItem(name);
  else localStorage.setItem(name, text);
}
