// %% Setup
// TODO: move the seed to a config file
const seed = 42;

/* FIXME: replace with a seeded generator */
function random(): number {
  return Math.random();
}

/**
 * Mean of a list.
 * HACK: returns NaN for an empty list
 */
export function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

// %% Run
const todo = 1; // not listed: "todo" here is an identifier, not a comment keyword
console.log(mean([random(), seed, todo]));
