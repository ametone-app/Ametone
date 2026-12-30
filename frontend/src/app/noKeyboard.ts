/** For `onOpenAutoFocus`: on a touch screen a window opens without selecting its first field, so no keyboard comes up. */
export const noKeyboard = (e: Event) => { if (matchMedia("(hover: none)").matches) e.preventDefault(); };
