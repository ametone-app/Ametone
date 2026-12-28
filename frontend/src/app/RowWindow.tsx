import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useRowWindow } from "./useRowWindow";

interface Props<T> {
  items: T[];
  /** One row, with its key. */
  row: (item: T, index: number) => ReactNode;
  as?: "div" | "ul";
  className?: string;
  "aria-label"?: string;
}

/** A list of rows on a scrolling page; of a long one only the rows near the screen are drawn. */
export function RowWindow<T>({ items, row, as: Tag = "div", className, ...label }: Props<T>) {
  const box = useRef<HTMLElement | null>(null), n = items.length;
  const { from, to, whole, style } = useRowWindow(box, n);
  // What screen readers count: a row's place among all of them, not among the drawn ones.
  useLayoutEffect(() => {
    [...(box.current?.children ?? [])].forEach((c, i) => {
      if (Tag === "div") c.setAttribute("role", "listitem");
      if (whole) return void (c.removeAttribute("aria-posinset"), c.removeAttribute("aria-setsize"));
      c.setAttribute("aria-posinset", String(from + i + 1));
      c.setAttribute("aria-setsize", String(n));
    });
  });
  return (
    <Tag ref={(el: HTMLElement | null) => { box.current = el; }} {...label} role="list" className={className} style={style} data-row-window={whole ? undefined : n}>
      {items.slice(from, to).map((it, i) => row(it, from + i))}
    </Tag>
  );
}
