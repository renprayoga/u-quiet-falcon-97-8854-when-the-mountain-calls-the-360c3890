// A small seeded random number generator (mulberry32): the same seed gives the same
// pass, the same quest and the same clue, which is what makes the screenshot scenes
// repeatable and what lets two players compare runs by seed.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [0, n). */
export function roll(rng, n) {
  return Math.floor(rng() * n);
}

/** One element of `list`, uniformly. */
export function pick(rng, list) {
  return list[roll(rng, list.length)];
}

/** Fisher-Yates shuffle of a copy. */
export function shuffled(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = roll(rng, i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
