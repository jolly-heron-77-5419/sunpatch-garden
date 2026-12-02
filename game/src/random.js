// A tiny seeded random generator (mulberry32) so the world, the weather and
// the screenshot scenes are reproducible from one seed.

/** Create a generator from a 32-bit seed. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return {
    /** Next float in [0, 1). */
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Integer in [0, n). */
    int(n) {
      return Math.floor(this.next() * n);
    },
    /** Pick one element of an array. */
    pick(array) {
      return array[Math.floor(this.next() * array.length)];
    },
    /** Float in [min, max). Handy for scattering petals and snow. */
    range(min, max) {
      return min + this.next() * (max - min);
    },
  };
}
