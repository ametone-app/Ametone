import { useRef, type ReactNode } from "react";
import { useIsMobile } from "@/util/useMediaQuery";
import { FilesCard, type FilesCardProps } from "./FilesCard";
import { SourceSearchCard } from "./SourceSearchCard";
import { useSharedRoom } from "./sharedRoom";

/** Import with nothing open, the same in a browser, the desktop app and the Android app: Search as tall as its results
 *  need, Files in the rest of the page (IMP-65, sharedRoom.ts). */
export function SourcePage({ children, ...files }: FilesCardProps & { children?: ReactNode }) {
  const page = useRef<HTMLDivElement>(null);
  const phone = useIsMobile();
  useSharedRoom(page);
  return (
    <div ref={page} data-cards data-phone={phone || undefined} className="import-page mx-auto w-full min-w-0 max-w-3xl">
      <div data-import="search"><SourceSearchCard /></div>
      <div data-import="files"><FilesCard {...files} /></div>
      {children}
    </div>
  );
}
