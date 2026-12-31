import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "my-you-eye";
import { InfoLabel } from "@/features/settings/InfoLabel";

/** One of Import's two cards (Search on top, Files under it); the explanation sits in the title's (i),
 *  `extra` at the end of its row, `under` lies beneath everything in the card. */
export function ImportCard({ title, info, label, extra, under, children }: { title: string; info: string; label?: string; extra?: ReactNode; under?: ReactNode; children: ReactNode }) {
  return (
    <Card aria-label={label ?? title} className="relative min-w-0">
      {under}
      <CardHeader>
        <CardTitle><span className="flex flex-wrap items-center gap-y-1"><InfoLabel info={info}>{title}</InfoLabel>{extra}</span></CardTitle>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-3">{children}</CardContent>
    </Card>
  );
}
