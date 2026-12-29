/** The words of one of the page's stylesheets: its file (as it was loaded), else the rules the page has in memory. */
async function wordsOf(n: HTMLElement): Promise<string> {
  if (!(n instanceof HTMLLinkElement)) return n.textContent ?? "";
  try {
    const r = await fetch(n.href, { signal: AbortSignal.timeout(1500) });
    if (r.ok) return await r.text();
  } catch {
    /* no answer: from memory */
  }
  return [...(n.sheet?.cssRules ?? [])].map((r) => r.cssText).join("\n");
}

/** Gives the window this page's styles, theme and colours, and keeps them the same; its own ground stays clear. The styles
 *  are written into it, never linked: `ready` is when they apply, so it is not measured or shown bare. */
export function sameLook(win: Window): { ready: Promise<void>; stop: () => void } {
  const doc = win.document, from = document.documentElement, to = doc.documentElement;
  doc.title = "Ametone";
  let turn = 0;
  const sheets = async () => {
    const mine = ++turn, words = await Promise.all([...document.head.querySelectorAll<HTMLElement>("style, link[rel=stylesheet]")].map(wordsOf));
    if (mine !== turn) return;
    doc.head.querySelectorAll("style").forEach((n) => n.remove());
    for (const w of words) doc.head.append(Object.assign(doc.createElement("style"), { textContent: w }));
  };
  const look = () => {
    for (const a of [...to.attributes]) if (!from.hasAttribute(a.name)) to.removeAttribute(a.name);
    for (const a of from.attributes) to.setAttribute(a.name, a.value);
    to.dataset.miniWindow = "";
  };
  look();
  const ready = sheets();
  const attrs = new MutationObserver(look), head = new MutationObserver(() => void sheets());
  attrs.observe(from, { attributes: true });
  head.observe(document.head, { childList: true });
  return { ready, stop: () => { attrs.disconnect(); head.disconnect(); } };
}
