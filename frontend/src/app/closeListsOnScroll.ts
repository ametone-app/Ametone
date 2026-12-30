const LISTS = "[data-radix-popper-content-wrapper] > *";

/** Closed by an Esc sent to the list itself, which goes no further than the list. */
function close(el: HTMLElement) {
  el.addEventListener("keydown", (k) => k.stopPropagation(), { once: true });
  el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
}

// An open list or menu closes when the page behind it scrolls: it is drawn outside the page and would lag behind it.
// A phone moves the page some frames before the page hears of it, so there the finger's touch beside the list closes it.
export function closeListsOnScroll(): () => void {
  const scrolled = (e: Event) => {
    if (e.target !== document && e.target !== document.getElementById("app-main")) return;
    document.querySelectorAll<HTMLElement>(LISTS).forEach(close);
  };
  const touched = (e: PointerEvent) => {
    const at = e.target as Element;
    // The list's own button closes it by its press; behind a menu that holds the page still, nothing scrolls.
    if (e.pointerType !== "touch" || at.closest(`${LISTS}, [aria-expanded=true]`) || document.body.style.pointerEvents === "none") return;
    document.querySelectorAll<HTMLElement>(`${LISTS}[data-state=open]:not([role=tooltip]:not([data-info-text]))`).forEach((el) => {
      el.style.visibility = "hidden"; // in this frame; the closing itself takes a few
      close(el);
    });
  };
  document.addEventListener("scroll", scrolled, true);
  document.addEventListener("pointerdown", touched, true);
  return () => {
    document.removeEventListener("scroll", scrolled, true);
    document.removeEventListener("pointerdown", touched, true);
  };
}
