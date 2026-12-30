/** An (i) text laid out to be read at a glance (VIS-27): what it does first; options ("• Name: what it does", one a line) as
 *  rows with their names set off; what follows them, or a second line, set apart below. */
export function HintText({ text }: { text: string }) {
  const lines = text.split("\n");
  const options = lines.filter((l) => l.startsWith("• ")).map((l) => { const at = l.indexOf(": "); return [l.slice(2, at), l.slice(at + 2)] as const; });
  const plain = lines.filter((l) => !l.startsWith("• "));
  const lead = lines[0]!.startsWith("• ") ? null : plain.shift();
  return (
    <div className="flex min-w-0 flex-col gap-2.5 text-sm">
      {lead && <p className="m-0">{lead}</p>}
      {options.length > 0 && (
        <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2">
          {options.map(([name, what]) => (
            <div key={name} className="contents">
              <dt className="max-w-24 font-semibold">{name}</dt>
              <dd className="m-0 text-muted">{what[0]!.toUpperCase() + what.slice(1)}</dd>
            </div>
          ))}
        </dl>
      )}
      {plain.length > 0 && <div className="flex flex-col gap-1.5 border-t border-border pt-2.5 text-muted">{plain.map((l) => <p key={l} className="m-0">{l}</p>)}</div>}
    </div>
  );
}
