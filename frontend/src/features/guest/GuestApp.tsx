import { QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "my-you-eye";
import { NowPlayingLogo } from "@/app/NowPlayingLogo";
import { queryClient } from "@/app/queryClient";
import { Capsule } from "@/app/going/Capsule";
import { useAccent } from "@/features/backdrop/accent";
import { useSurfaceLook } from "@/features/surface/useSurfaceLook";
import { useLogoIcons } from "@/app/Logo";
import { Backdrop } from "@/features/backdrop/Backdrop";
import { SoftCopy } from "@/features/backdrop/ImageLayer";
import { inkMain } from "@/features/backdrop/ink";
import { PlayerChrome } from "@/features/player";
import { GuestView } from "./GuestView";
import { OpenInApp } from "./OpenInApp";

/** Guest mode's shell: the logo instead of tabs, the shared list, the same player, fog and rain behind. */
export function GuestApp() {
  useAccent(); // the link's picture gives the accent (features/guest/background.ts)
  useSurfaceLook();
  useLogoIcons(); // the tab and window icons in the same colour
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <>
          <Capsule />
          <div data-shell="" className="relative isolate min-h-full bg-bg text-fg">
            <Backdrop />
            <header data-pane="bar" className="pt-safe-top fixed inset-x-0 top-0 z-[var(--z-dropdown)] border-b border-border bg-surface-opaque">
              <div className="mx-auto flex h-[var(--topbar-h)] max-w-[var(--shell-max-w)] items-center gap-2.5 px-3 sm:px-6">
                {/* The live logo, as in the app: its bars follow the music, a tap pauses or resumes. */}
                <NowPlayingLogo home={location.hash} homeLabel="Ametone" className="size-9" />
                <span className="font-display text-lg font-extrabold">Ametone</span>
                <OpenInApp />
              </div>
            </header>
            <main id="app-main" className="mx-auto max-w-[var(--shell-max-w)] px-3 pb-[var(--page-end)] pt-[calc(var(--topbar-h)+var(--spacing-safe-top)+1.5rem)] sm:px-6" ref={inkMain}>
              <SoftCopy />
              <GuestView />
            </main>
            <PlayerChrome />
          </div>
        </>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
