import { useEffect } from "react";
import { create } from "zustand";
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "my-you-eye";
import { ASK_WINDOW, AskButtons } from "@/app/confirm";
import { finishMove, setMoveUi, type MoveQuestion } from "@/api/local/changeFolder";
import { phonePlugin } from "@/api/local/native";
import { during } from "@/app/going/going";
import { queryClient } from "@/app/queryClient";
import { toastFail } from "@/app/toastFail";

type Answer = "move" | "leave" | null;
const useAsked = create<{ q: (MoveQuestion & { answer: (a: Answer) => void }) | null }>(() => ({ q: null }));

const settle = (a: Answer) => {
  const { q } = useAsked.getState();
  useAsked.setState({ q: null });
  q?.answer(a);
};

/** After another Music Folder was picked: what happens to the songs that are not in it (PHN-51). A move that was
 *  interrupted goes on with the next start. */
export function MoveSongs() {
  const q = useAsked((s) => s.q);
  useEffect(() => {
    if (!phonePlugin()) return;
    setMoveUi({
      ask: (question) => new Promise((answer) => useAsked.setState({ q: { ...question, answer } })),
      moving: (total, work) => during({ kind: "files", title: "Moving Your Songs", progress: 0 }, (step) => work((done) => step({ note: `${done + 1} of ${total}`, progress: (done / total) * 100 }))),
    });
    // full-refetch: the phone's own songs have new places (read on the device).
    void finishMove().then((did) => { if (did) void queryClient.invalidateQueries(); }, (e: unknown) => toastFail("Could not finish moving your songs", "Moving songs failed", e));
  }, []);
  return (
    <Dialog open={!!q} onOpenChange={(on) => { if (!on) settle(null); }}>
      <DialogContent size="sm" showClose={false} className={ASK_WINDOW}>
        <DialogHeader>
          <DialogTitle>Move Your Songs Too?</DialogTitle>
          <DialogDescription>{q && `${q.count === 1 ? "1 song is" : `${q.count.toLocaleString()} songs are`} still in "${q.from}". Left there, ${q.count === 1 ? "it leaves" : "they leave"} the Library until you bring ${q.count === 1 ? "it" : "them"} back.`}</DialogDescription>
        </DialogHeader>
        <AskButtons>
          <Button variant="secondary" onClick={() => settle("leave")}>Leave</Button>
          <Button variant="primary" onClick={() => settle("move")}>Move</Button>
        </AskButtons>
      </DialogContent>
    </Dialog>
  );
}
