let made = "";
/** One still tile of fine noise, white and almost clear (0 to 2 of 255). A screen has few dark shades, so a faint gradient
 *  ends in visible steps; this breaks them up on the background (Backdrop.tsx) and on glass (`--glass-grain`). */
export function grain(): string {
  if (made) return made;
  const c = document.createElement("canvas");
  c.width = c.height = 160;
  const x = c.getContext("2d");
  if (!x) return "none";
  const d = x.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 255;
    d.data[i + 3] = Math.floor(Math.random() * 3);
  }
  x.putImageData(d, 0, 0);
  return (made = `url(${c.toDataURL()})`);
}
