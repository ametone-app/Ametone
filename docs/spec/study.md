# Study

The tab between Library and Stats (`#/study`): a timer for focus and breaks over a picture, with a sound of its own. Its settings are kept on the device, per account using it; the time studied is on the server (STA-27). Guards: `frontend/tests/study-check.mjs`, `study-devices-check.mjs`, `study-entry-check.mjs`.

## The timer

- **STY-01** 25 minutes of focus, 5 minutes of break and 4 rounds at first, at most 8 rounds. The pencil stands at the time's upper right corner, further out the larger the digits, always of one size, in the tab and full screen; the time stays in the middle. It opens Focus, Break and Rounds; what is set is remembered. The window hangs from the middle of the time and stays there while the pencil moves with the digits. During a session it is not there.
- **STY-07** Study's tab and its big view have the players' layout (PLY-66): the time, the sound's name, the rounds, a row of five (Stop, Previous, Play or Pause, Next, Break) and the footer: the picture at the left, full screen at the right. What needs a session (Stop, Break) is greyed out without one; Previous and Next with None. A press above the controls opens the big view, also without a session.
- **STY-02** A line per round and a cup for each break between them; no break after the last round. The line of the round now fills as it passes. The lines only show, they are not pressed.
- **STY-03** Start opens the big view: the same layout over the whole window. It slides up and down like the full player: the arrow at the top left, the footer's button, Esc, Back and a drag down leave it and the timer runs on. No island in it. Pause holds the timer and the sound together and brings both back. Break goes on to the break, in a break to the next round (greyed out in the last round).
- **STY-04** The time counts by the clock, also while the page is in the background or the phone sleeps. A page loaded again finds its session paused where it was. A session starts without a network too, from the first visit on and after every update: the page names all its workers and the service worker keeps them (`vite.config.ts`, `sw.js`); a clock worker that cannot load is replaced by the page's own beats (`pulse.ts`). Guard: `frontend/tests/study-offline-check.mjs`.
- **STY-05** Bell After Each Round, on at first: a singing bowl after each round and each break, also in the Android app with the screen locked (STY-37).
- **STY-08** A break pauses what sounds: it fades out as the break begins and comes back with the next round, unless it was paused by hand or something else was played meanwhile. Any Play starts it in the break. The second line says "Paused for the break".
- **STY-06** On a computer the picture takes the height the cards leave, and the island's room under the cards is always free: with an island they show whole above it, and nothing changes size when it comes or goes.

## Pictures

- **STY-10** Rain on Glass (first), By the Fire, Old Books, Misty Hills, Harbour, and your own, chosen with the picture button in the footer, also during a session. They are CC0, credited in `frontend/src/features/study/pictures/CREDITS.md`. What lies on a picture is white on a dark veil in every theme; the cards, lists and island follow the theme.

## Sound

- **STY-20** Radio, Playlist, Ambience (the first choice) or None (silence), one at a time, no mixing and no volume of its own (Ambience follows Background Sound's volume). They play with and without a session: a press plays at once and pauses what played before, a press on what sounds pauses it. Under them two rows: what plays, with its own Play or Pause and the list, and the bell.
- **STY-21** Ambience is Study's own choice of the mixes, with One Mix, All in Turn, Shuffle and Change Every. It does not turn on Background Sound.
- **STY-22** Radio: the list opens without the keyboard on a touch screen, as every window with a list or an editor does (`app/noKeyboard.ts`); stations are searched by name or kind of music in the open Radio Browser list, which gets the typed words and nothing else. Five stations come with the app (LoFi Cafe Chilling, the first choice; LOFI BEATS, FluxFM Chillhop, Hunter.FM Lo-Fi, Nightwave Plaza) and cannot be removed. SomaFM is left out: it does not allow other apps. Streams the page cannot play (not https, or HLS) are not listed. The station chosen as the list closes joins the list after the five; × removes it. A station that breaks off is tried again three times, then a message says so.
- **STY-23** Playlist: any of your playlists, in its order, in the player itself (`playList`): with Up Next, plays and Stats, silent when it ends. Picked again, it goes on where it was. Whatever else the player plays stands under Playlist too. With no playlist picked yet the press opens the list and changes nothing else.
- **STY-24** A tile is blue, and glows, only while its sound is heard; None while silence is chosen. In silence the line names the last choice with a Play icon: that is what Start plays. Music paused in Study or during a session counts as the last choice. After a start of the app Study is silent until something is pressed. The same holds for the rows of the lists.
- **STY-25** The glow is the small player's (`IslandLight`), by Island Light (VIS-49): with the beat for music, slowly for radio and Ambience, which have none.

## A session and the sound

- **STY-30** A station or mix has the same small player as a song (PLY-74), on every tab, in the Library on a computer under the player panel, which keeps your own song. A tap on it opens the big view. Closed or moved to the side it ends, and your song is there again, paused at its second. A song played takes its place; nothing is asked.
- **STY-31** Stop, in Study, ends the session; the × of the small player ends only the sound, and the timer runs on. Without sound and without a song there is no small player, also during a session.
- **STY-32** A session touches the sound at Start, in breaks (STY-08) and with the big Pause (STY-03), and at no other time. Start: what plays goes on; in silence the last choice starts. At the end and on Stop the sound stays as it is. Any sound goes with a session: a song of the Library picked meanwhile, an opened file, playback moved or sent here from another device. Background Sound waits for the whole session.
- **STY-33** Every tab can be used during a session, and nothing is asked. Only a song played in Import asks "End the session?" first (`app/sessionGate.ts`): End Session ends it and plays the song, Keep Studying changes nothing.
- **STY-34** A song open in Import has the island meanwhile (it holds Cancel and Save), then it is the sound's again. Opening it neither ends nor pauses the session.
- **STY-35** Stop When Idle For also stops a station or a mix; it waits while a session runs (PLY-65).
- **STY-36** During a session Space pauses the timer with the sound in Study, elsewhere the sound alone. Headphones and the lock screen pause both. The logo's tap pauses and resumes whatever sounds.
- **STY-37** The session is in the phone's notification and lock screen and in the computer's media entry (GNOME's notification list, the media keys), from Start to the end, also in a silent break, while paused and with None (`card.ts`). One entry, the one music has:
  - A round: "Focus · Round 2 of 4", "Until 15:20 · Rainy Night" (without the sound's name with None). A break: "Break", "Until 15:25 · Next: round 3". Paused: "Paused · Round 2 of 4", "14:12 left".
  - Study's picture; on Android a bar through the round or break, which is not dragged. Previous, Pause and Next; with None only Pause. A tap on Android opens Study.
  - The Android app stays awake for the whole session: its service holds the phone awake and wakes the page as a round or break ends (`PlaybackService.java` in ametone-android). A computer keeps the entry through silence with a silent sound (`silence.ts`).

## Today and This Week

- **STY-40** Today: the time against the goal (2 hours at first, set by a tap on it), finished rounds, days in a row (a minute counts), and the best two hours of the last 30 days once there is an hour to go by. This Week: the days from Monday as bars, and their sum. Only focus counts, not breaks or pauses.
