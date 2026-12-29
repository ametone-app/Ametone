/** Instead of the app in a browser that does not know the design's colours, in the browser's own ones. */
export function TooOld() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center" style={{ color: "CanvasText", background: "Canvas" }}>
      <h1 className="text-xl font-semibold">This Browser Is Too Old</h1>
      <p className="max-w-md">Ametone needs a newer one: Chrome or Edge 111, Firefox 113, Safari 16.4 or later. Update it, then open this page again.</p>
    </main>
  );
}
