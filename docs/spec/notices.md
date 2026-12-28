# Notices (NTC)

How the app says that something happened, goes on, or needs an answer: toasts, the capsule, cards.
Code: `app/toast.ts`, `app/going/` (`messages.ts` which toast shows, `CapsuleMessage.tsx` how; `useGoing.tsx` every status in its order, `GoingOn.tsx` hands them over, `Capsule.tsx` the capsule and its list, `going.ts` work this page waits for, `serverWork.ts`), `styles/capsule.css`, `app/serverBack.ts`.

- **NTC-01** Three kinds, told apart by what they ask for. A **toast** says that something happened and leaves by itself (VIS-11, VIS-22, VIS-23). The **capsule** says what goes on meanwhile and stays as long as it is true. A **card** in the page asks for an answer or names something only the user can settle: Needs an Update, Can't Open Your Music Folder, the question about a new folder's tracks. Nothing that begins or ends by itself is a card: a notice never moves the page.
- **NTC-02** Everything that goes on is in the capsule and has no sign of its own elsewhere; a new status gets its line there. Its lines, in this order:

  | Line | Shows while | Button | More |
  |---|---|---|---|
  | Library Away | the server does not answer (PHN-12), or it answers and its music folder is away (LIB-63) | Retry | which of the two it is, and what is shown meanwhile |
  | 2 Songs Not in the Library Yet | their audio is saved, but not their record (SRV-44); editors and admins | Retry | that the audio is safe |
  | Importing 4 of 10, then "2 Tracks Not Imported" | the import queue works, or tracks could not be imported (IMP-81) | Stop, then Clear | a press opens the list: Now, Waiting, Not Imported with Try Again |
  | Searching 3 of 6, then "6 Songs Searched" | songs are looked up, one or several, or their details wait for Save or Discard (LIB-75) | Show, which opens the list | "In Import" when it is the editor's song alone; nothing once the editor took it over |
  | Downloading 5 Tracks, or "5 Tracks Waiting for Wi-Fi" | what is kept offline is on its way or waits (for Wi-Fi, the server or space); automatic copies are not named | Show, when it waits for space | the kept item, 3 of 8 |
  | Uploading 2 of 5 | tracks of the phone go to the server | | |
  | Looking for New Files, Rebuilding the Index, Installing a Plugin | the server works on something this page started | | |
  | 3 Changes Waiting | the library is away, or it is there and has not taken changes for 3 minutes (SRV-40) | | that they are safe and go by themselves |

- **NTC-03** Closed, it is a mark of 48 x 6 px without words, centred under the top bar on a phone and a computer. It fills with the progress of all that runs taken together, and is full when nothing says how far it is. The accent colour: it runs by itself. Amber: someone has to do something, or something cannot be reached. It is pressed on 76 x 28 px.
- **NTC-04** It comes after 3 seconds of work and goes 3 seconds after the last one ended, so short work and short breaks do not show. When the library goes away it says "Library Away" once for 4 seconds, then only the amber mark is left. The app asks the server again and again by itself, and Retry asks at once.
- **NTC-05** A press grows it into its list, "Going On", in the chosen surface; the page behind darkens a little. The ×, a press outside, Esc or Back shrink it back. Its colour comes back only when it is nearly the mark again, never on the large box; the same after a message. It never opens by itself, and a long list scrolls. With Performance Mode or reduced motion nothing grows or glides. Nothing on the page moves when it comes, opens or goes.
- **NTC-06** An import whose server does not answer shows "Waiting for the server" instead of a count, and the app keeps asking: nothing stands still on an old number.
- **NTC-07** The desktop app started without its music folder has an empty page with a card: Try Again and Choose Another Folder (DSK, LIB-63). No capsule beside it.
- **NTC-08** A toast has no place of its own: the capsule grows into it (its look and time: VIS-23) and then shrinks back to the mark, or to nothing when nothing goes on. The message stands alone, without the progress. The next one takes its place without shrinking in between; at most two wait, errors first. With the list open the message is a line at the list's lower end instead, which goes away with it, and the list stays open. A Shared list's page for guests shows its toasts the same way.

Guards: `frontend/tests/messages-check.mjs` (toasts), `frontend/tests/import-pill-check.mjs` (place, size, times, the library away, an import that loses its server), `missing-files-check.mjs` (the folder), `waiting-changes-check.mjs` (changes), `slow-answer-check.mjs` (slow is not away), `offline-truth-check.mjs` (kept offline waits).
