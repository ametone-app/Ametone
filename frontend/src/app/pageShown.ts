import { createContext, useContext } from "react";

/** Whether the kept page around this is the one on screen (KeptPages): what repeats by itself stops while it is not. */
export const PageShown = createContext(true);
export const usePageShown = () => useContext(PageShown);
