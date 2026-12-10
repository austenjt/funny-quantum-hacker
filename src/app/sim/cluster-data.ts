/**
 * The "theoretical" cluster.
 *
 * Numbers follow Google Quantum AI's March 2026 estimate for breaking 256-bit elliptic curve
 * keys (ECDLP-256, the math behind Bitcoin signatures) with Shor's algorithm, which Cloudflare
 * cited when it pulled its post-quantum deadline forward to 2029:
 *   - fewer than 1,200 to 1,450 logical qubits
 *   - fewer than 500,000 physical superconducting qubits
 *   - 70 to 90 million Toffoli gates, a run time of minutes
 * No machine this size exists. Today's largest chips have about a thousand physical qubits.
 */
export const RESEARCH = {
  logicalQubits: 1_450,
  physicalQubitBudget: 500_000,
  toffoliGates: 70_000_000,
  source: 'Google Quantum AI, March 2026 (ECDLP-256 resource estimate)',
} as const;

/** Popular US girls' names, 1900-1929 (Social Security Administration top names). */
export const NODE_NAMES = [
  'Mary', 'Helen', 'Margaret', 'Dorothy', 'Ruth', 'Anna', 'Mildred', 'Elizabeth',
  'Frances', 'Virginia', 'Marie', 'Evelyn', 'Alice', 'Florence', 'Lillian', 'Rose',
  'Irene', 'Louise', 'Edna', 'Gladys', 'Ethel', 'Josephine', 'Catherine', 'Ruby',
] as const;

export interface NodeSpec {
  index: number;
  name: string;
  physicalQubits: number;
  logicalQubits: number;
  model: string;
}

const MODELS = ['Cryo-SC 7', 'Cryo-SC 7X', 'Lattice-Q 4', 'Cryo-SC 8'];

/** Builds the cluster: physical qubits stay under the 500k budget, logical qubits add to 1,450. */
export function buildCluster(): NodeSpec[] {
  const n = NODE_NAMES.length;
  const baseLogical = Math.floor(RESEARCH.logicalQubits / n);
  const extra = RESEARCH.logicalQubits - baseLogical * n;
  return NODE_NAMES.map((name, i) => {
    const logical = baseLogical + (i < extra ? 1 : 0);
    // about 340 physical qubits per logical qubit (surface code), with a little jitter per machine
    const physical = logical * 330 + ((i * 7919) % 1500);
    return { index: i + 1, name, physicalQubits: physical, logicalQubits: logical, model: MODELS[i % MODELS.length] };
  });
}
