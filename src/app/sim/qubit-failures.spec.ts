import { rollFailures } from './qubit-failures';

describe('rollFailures', () => {
  it('rolls once per newly lit dot and keeps earlier results', () => {
    const first = rollFailures([], 3, () => 0.005);
    expect(first).toEqual([true, true, true]);
    const second = rollFailures(first, 5, () => 0.5);
    expect(second).toEqual([true, true, true, false, false]);
  });

  it('fails a dot only below the 1% chance', () => {
    expect(rollFailures([], 2, () => 0.0099)).toEqual([true, true]);
    expect(rollFailures([], 2, () => 0.01)).toEqual([false, false]);
  });

  it('starts over when a new run lights fewer dots', () => {
    expect(rollFailures([true, false, true], 1, () => 0.9)).toEqual([false]);
  });

  it('turns roughly 1% of dots red', () => {
    const dots = rollFailures([], 100_000);
    const red = dots.filter(Boolean).length;
    expect(red).toBeGreaterThan(700);
    expect(red).toBeLessThan(1300);
  });
});
