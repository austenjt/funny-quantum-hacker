/** Chance that a qubit dot fails (turns red) at the moment it lights up. */
export const QUBIT_FAILURE_CHANCE = 0.01;

/**
 * Extends the failure list to cover `lit` dots. Dots already rolled keep their result; each newly
 * lit dot gets its own roll. When fewer dots are lit than before (a new run), the list restarts.
 */
export function rollFailures(
  previous: readonly boolean[],
  lit: number,
  random: () => number = Math.random,
  chance = QUBIT_FAILURE_CHANCE,
): boolean[] {
  const kept = lit < previous.length ? [] : [...previous];
  for (let i = kept.length; i < lit; i++) {
    kept.push(random() < chance);
  }
  return kept;
}
