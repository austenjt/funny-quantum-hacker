import { NODE_NAMES, RESEARCH, buildCluster } from './cluster-data';

describe('buildCluster', () => {
  const nodes = buildCluster();

  it('names one machine per 1900-1929 name', () => {
    expect(nodes.map((n) => n.name)).toEqual([...NODE_NAMES]);
  });

  it('adds up to the research estimate', () => {
    expect(nodes.reduce((s, n) => s + n.logicalQubits, 0)).toBe(RESEARCH.logicalQubits);
    const physical = nodes.reduce((s, n) => s + n.physicalQubits, 0);
    expect(physical).toBeLessThan(RESEARCH.physicalQubitBudget);
    expect(physical).toBeGreaterThan(450_000);
  });
});
