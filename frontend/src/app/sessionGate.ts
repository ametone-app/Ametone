// A song in Import does not sound during a Study session: it asks here first (features/study/study.ts answers).
type Go = () => void;
let gate: { runs(): boolean; ask(go: Go): void } = { runs: () => false, ask: () => {} };
export const setSessionGate = (g: typeof gate) => void (gate = g);

export const sessionRuns = () => gate.runs();

/** True while a session runs: "End the session?" is asked, and `go` follows End Session. */
export function sessionHolds(go: Go): boolean {
  if (!gate.runs()) return false;
  gate.ask(go);
  return true;
}
