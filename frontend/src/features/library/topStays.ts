/** A window that opens downward (LIB-24): its top stands where the open window is centred, and moves up only when the
 *  window would leave the screen. `form` is its content, with one part that opens (`data-opens-down`, styles/dialogs.css). */
export function topStays(form: HTMLElement | null) {
  const box = form?.closest<HTMLElement>('[role="dialog"]'), part = form?.querySelector<HTMLElement>("[data-opens-down]");
  if (!box || !part) return;
  let top = 0;
  const screen = () => window.innerHeight;
  const margin = () => Math.max(0, (screen() - parseFloat(getComputedStyle(box).maxHeight)) / 2) || 0;
  const place = () => { box.style.top = `${Math.max(margin(), Math.min(top, screen() - margin() - box.offsetHeight))}px`; };
  const centre = () => {
    if (!part.offsetParent) return place(); // a rule is open in its place
    const closed = (part.firstElementChild?.scrollHeight ?? 0) + parseFloat(getComputedStyle(part).marginTop) * -1 - part.offsetHeight;
    top = (screen() - box.offsetHeight - (part.dataset.opensDown === "true" ? 0 : closed)) / 2;
    place();
  };
  box.style.translate = "-50% 0";
  centre();
  const grows = new ResizeObserver(place);
  grows.observe(box);
  window.addEventListener("resize", centre);
  return () => { grows.disconnect(); window.removeEventListener("resize", centre); };
}
