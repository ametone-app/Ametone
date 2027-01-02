import myYouEye from "my-you-eye/eslint";
import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

const SOUND = {
  selector: "NewExpression[callee.name=/^(Audio|AudioContext)$/]",
  message: "Sound goes through src/app/sounds.ts: report it there, then add the file to the list in eslint.config.js.",
};
// Every question is asked in one window (docs/spec/visual-language.md VIS-58).
const ASK = [
  {
    selector: "JSXElement[openingElement.name.name='DialogContent']:not(:has(JSXAttribute[name.name='className'] Identifier[name='ASK_WINDOW'])) JSXElement[openingElement.name.name='DialogTitle'] :matches(JSXText[value=/\\?\\s*$/], Literal[value=/\\?\\s*$/], TemplateElement[value.raw=/\\?\\s*$/])",
    message: "A question is asked with confirm() from app/confirm.tsx; a window of its own takes ASK_WINDOW and AskButtons from there. First: can it be undone? Then no question, but toastUndo().",
  },
  {
    selector: "ImportSpecifier[imported.name=/^(AlertDialog|ConfirmDialog)$/]",
    message: "A question is asked with confirm() from app/confirm.tsx.",
  },
  {
    selector: "CallExpression[callee.name='confirm'] Property[key.name=/^(confirmLabel|cancelLabel)$/] > Literal[value=/^(Yes|No|OK|Ok|Confirm|Sure)$/]",
    message: "The button says what it does: Delete, Sign Out, Replace.",
  },
  {
    selector: "CallExpression[callee.name='confirm'] > ObjectExpression:not(:has(> Property[key.name='confirmLabel']))",
    message: "The button repeats the title's action: give confirmLabel.",
  },
];
// Every press answers within 0.1 s, also with a large library (docs/spec/visual-language.md VIS-51).
const FAST = [
  {
    selector: 'CallExpression[callee.property.name="map"] JSXOpeningElement[name.name=/^(MediaRow|TrackRow|ResultRow|PhoneAudioRow|SongRow)$/]',
    message: "This draws every row of a list that may be long: use app/RowWindow.tsx on a page, VirtualList (my-you-eye) in a window. A list that is always short says so: eslint-disable-next-line no-restricted-syntax -- <at most how many>.",
  },
  {
    selector: "CallExpression[callee.name=/^(usePlayer|usePlayerTime|useSelection|useOffline|useLibraryUi|useShared|useKept)$/][arguments.length=0]",
    message: "This draws again on every change of the store: ask for the one value, usePlayer((s) => s.playing).",
  },
  {
    selector: "Literal[value=/\\btransition-(all|\\[(width|height|top|left|right|bottom|margin|padding|filter|box-shadow))/]",
    message: "Motion changes place (transform) and opacity only (VIS-50).",
  },
  {
    selector: "MemberExpression[property.name='setValueCurveAtTime']",
    message: "Chrome on Android sometimes skips a whole curve (PLY-41): use short straight pieces, linearRampToValueAtTime.",
  },
];
// A player's buttons are built once (docs/spec/player.md PLY-74).
const PLAYERS = [
  {
    selector: "ImportDeclaration[source.value='lucide-react'] ImportSpecifier[imported.name=/^(Pause|SkipBack)$/]",
    message: "Play and Pause are RoundPlay, PlayPauseButton or PlayPauseIcon, Previous and Next are StepButtons (src/features/player/).",
  },
];

export default tseslint.config(
  { ignores: ["dist", "node_modules"] },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended, reactHooks.configs.flat.recommended],
    languageOptions: { ecmaVersion: 2023, globals: globals.browser },
    // Whatever sounds reports to src/app/sounds.ts, or it plays on through a phone call (docs/spec/player.md PLY-67).
    rules: {
      "no-restricted-syntax": ["error", SOUND, ...PLAYERS, ...ASK, ...FAST],
    },
  },
  {
    files: [
      "src/app/sounds.ts", "src/api/local/measure.ts", "src/features/player/engine.ts", "src/features/player/together/along.ts", "src/features/player/output.ts",
      "src/features/ambient/voice.ts", "src/features/study/sound.ts", "src/features/study/silence.ts",
      "src/features/download/preview/player.ts", "src/features/download/phone/phonePlay.ts", "src/features/download/phone/meter.ts",
    ],
    rules: { "no-restricted-syntax": ["error", ...PLAYERS, ...ASK, ...FAST] },
  },
  {
    files: ["src/features/player/PlayIcon.tsx", "src/features/player/Transport.tsx"],
    rules: { "no-restricted-syntax": ["error", SOUND, ...ASK, ...FAST] },
  },
  myYouEye,
);
