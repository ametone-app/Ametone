// Whether this page is writing to the server right now, or did a moment ago: a list asked for then could still be the old one.
let going = 0;
let last = 0;

/** Counts one write until it is answered. */
export async function noteWrite<T>(answer: Promise<T>): Promise<T> {
  going++;
  try {
    return await answer;
  } finally {
    going--;
    last = Date.now();
  }
}

export const writesQuiet = (ms: number) => going === 0 && Date.now() - last >= ms;
