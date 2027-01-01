// @ts-check
/**
 * Deterministic seedable PRNG (Mulberry32) for reproducible simulation and gameplay.
 * @module engine/core/rng
 */

/**
 * @typedef {Object} SeededRng
 * @property {number} seed - Initial normalized 32-bit unsigned seed.
 * @property {() => number} next - Next float in [0, 1).
 * @property {(min: number, max: number) => number} int - Inclusive integer in [min, max].
 * @property {(min: number, max: number) => number} float - Float in [min, max).
 * @property {(probability: number) => boolean} chance - Returns true with probability p.
 * @property {<T>(items: readonly T[]) => T | undefined} pick - Picks one element uniformly.
 * @property {<T>(items: readonly T[]) => T[]} shuffle - Returns a new shuffled copy.
 * @property {(salt: number | string) => SeededRng} fork - Derives a deterministic child RNG.
 * @property {() => number} getState - Returns current internal 32-bit state.
 * @property {(nextState: number) => void} setState - Restores internal 32-bit state.
 */

const DEFAULT_SEED = 0x6d2b79f5;

/**
 * Hashes a number or string seed into an unsigned 32-bit integer.
 * @param {number | string | undefined} seed
 * @returns {number}
 */
export function normalizeSeed(seed) {
  if (typeof seed === "number" && Number.isFinite(seed)) {
    return seed >>> 0;
  }
  if (typeof seed === "string") {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }
  return DEFAULT_SEED;
}

/**
 * Creates a Mulberry32 deterministic pseudo-random number generator.
 * @param {number | string} [seed]
 * @returns {SeededRng}
 */
export function createRng(seed) {
  const initialSeed = normalizeSeed(seed);
  let state = initialSeed;

  /** @returns {number} */
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * @param {number} min
   * @param {number} max
   * @returns {number}
   */
  function int(min, max) {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    if (hi <= lo) return lo;
    return lo + Math.floor(next() * (hi - lo + 1));
  }

  /**
   * @param {number} min
   * @param {number} max
   * @returns {number}
   */
  function float(min, max) {
    return min + next() * (max - min);
  }

  /**
   * @param {number} probability
   * @returns {boolean}
   */
  function chance(probability) {
    if (probability <= 0) return false;
    if (probability >= 1) return true;
    return next() < probability;
  }

  /**
   * @template T
   * @param {readonly T[]} items
   * @returns {T | undefined}
   */
  function pick(items) {
    if (!items || items.length === 0) return undefined;
    return items[Math.floor(next() * items.length)];
  }

  /**
   * @template T
   * @param {readonly T[]} items
   * @returns {T[]}
   */
  function shuffle(items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  /**
   * @param {number | string} salt
   * @returns {SeededRng}
   */
  function fork(salt) {
    const mixed = (state ^ Math.imul(normalizeSeed(salt), 0x9e3779b1)) >>> 0;
    return createRng(mixed);
  }

  return {
    seed: initialSeed,
    next,
    int,
    float,
    chance,
    pick,
    shuffle,
    fork,
    getState() {
      return state >>> 0;
    },
    setState(nextState) {
      state = normalizeSeed(nextState);
    },
  };
}
