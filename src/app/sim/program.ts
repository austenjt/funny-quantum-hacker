import { NodeSpec, RESEARCH } from './cluster-data';

/**
 * Writes the dashboard as an OpenUI Lang program, one statement per line. The app "streams"
 * these lines into the OpenUI renderer so the cluster appears to come online machine by machine.
 */
export function buildProgramLines(nodes: NodeSpec[]): string[] {
  const physical = nodes.reduce((sum, n) => sum + n.physicalQubits, 0);
  const logical = nodes.reduce((sum, n) => sum + n.logicalQubits, 0);
  const ids = nodes.map((n) => `n${n.index}`);
  return [
    'root = Dashboard(header, grid, log, reveal)',
    `header = ClusterHeader("SHOR-256 // secp256k1 cluster", ${nodes.length}, ${physical}, ${logical}, ${RESEARCH.toffoliGates})`,
    `grid = NodeGrid([${ids.join(', ')}])`,
    ...nodes.map(
      (n) => `n${n.index} = QuantumNode(${n.index}, ${JSON.stringify(n.name)}, ${n.physicalQubits}, ${n.logicalQubits}, ${JSON.stringify(n.model)})`,
    ),
    'log = JobLog("shor-256 job log")',
    'reveal = BalanceReveal("Wallet ledger")',
  ];
}
