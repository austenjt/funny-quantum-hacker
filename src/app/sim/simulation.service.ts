import { Injectable, computed, inject, signal } from '@angular/core';
import { BalanceResult, BalanceService } from './balance.service';
import { NodeSpec, RESEARCH, buildCluster } from './cluster-data';
import { buildProgramLines } from './program';

export type Phase = 'idle' | 'provisioning' | 'running' | 'done' | 'error';

interface Stage {
  until: number;
  label: string;
  nodeStatus: string;
}

/** Stages of the pretend run, keyed by overall progress (0 to 1). */
export const STAGES: Stage[] = [
  { until: 0.08, label: 'Cooling dilution refrigerators to 12 mK', nodeStatus: 'COOLING' },
  { until: 0.16, label: 'Calibrating distance-25 surface code', nodeStatus: 'CALIBRATING' },
  { until: 0.22, label: 'Loading secp256k1 curve and address history', nodeStatus: 'LOADING CURVE' },
  { until: 0.75, label: "Shor's algorithm: elliptic-curve point addition", nodeStatus: 'MODULAR ARITH' },
  { until: 0.88, label: 'Quantum Fourier transform', nodeStatus: 'QFT' },
  { until: 0.96, label: 'Measuring registers, classical post-processing', nodeStatus: 'MEASURING' },
  { until: 1.01, label: 'Decrypting wallet ledger', nodeStatus: 'SYNCING' },
];

const LOG_LINES: Array<[number, string]> = [
  [0.0, 'job 7f3a accepted by scheduler, 24 QPUs reserved'],
  [0.03, 'mixing chamber temperature 41 mK ... 19 mK ... 12 mK'],
  [0.09, 'surface code d=25 stabilisers converged, logical error rate 1.2e-12'],
  [0.13, 'magic-state factories online (15-to-1 distillation)'],
  [0.17, 'curve secp256k1 loaded, p = 2^256 - 2^32 - 977'],
  [0.2, 'public key point Q recovered from spend history'],
  [0.24, 'allocating 1,450 logical qubits across cluster'],
  [0.33, 'controlled point additions 18% ... lattice surgery nominal'],
  [0.45, 'decoherence event on node 15 (Lillian), re-routed to node 3 (Margaret)'],
  [0.52, 'controlled point additions 61%'],
  [0.66, 'controlled point additions 94%'],
  [0.76, 'inverse QFT over 2 x 256 qubit registers'],
  [0.86, 'QFT complete, 4096 shots queued'],
  [0.9, 'measurement histogram peaks found, continued-fraction solve'],
  [0.94, 'discrete log k recovered (verifying k*G == Q) ... OK'],
  [0.97, 'deriving wallet view, querying ledger'],
];

@Injectable({ providedIn: 'root' })
export class SimulationService {
  private readonly balances = inject(BalanceService);

  readonly nodes: NodeSpec[] = buildCluster();
  readonly phase = signal<Phase>('idle');
  readonly address = signal('');
  readonly program = signal<string | null>(null);
  readonly progress = signal(0);
  readonly logs = signal<string[]>([]);
  readonly result = signal<BalanceResult | null>(null);
  readonly error = signal<string | null>(null);
  readonly elapsedMs = signal(0);

  /** Per-node speed jitter so the machines don't move in lockstep. */
  private readonly speeds = this.nodes.map((_, i) => 0.85 + ((i * 37) % 30) / 100);
  private timers: ReturnType<typeof setInterval>[] = [];
  private runMs = 30_000;

  readonly stage = computed(() => {
    const p = this.progress();
    return STAGES.find((s) => p < s.until) ?? STAGES[STAGES.length - 1];
  });

  readonly gatesExecuted = computed(() => {
    const p = this.progress();
    const f = Math.min(1, Math.max(0, (p - 0.22) / (0.75 - 0.22)));
    return Math.floor(f * RESEARCH.toffoliGates);
  });

  nodeProgress(index: number): number {
    const p = this.progress();
    if (this.phase() === 'done') return 1;
    return Math.min(0.99, p * this.speeds[index - 1]);
  }

  nodeStatus(index: number): string {
    const phase = this.phase();
    if (phase === 'done') return 'IDLE';
    if (phase === 'error') return 'DECOHERED';
    if (phase === 'provisioning') return 'BOOTING';
    // a brief error-correction blip on a few nodes now and then
    const tick = Math.floor(this.elapsedMs() / 700);
    if ((tick + index * 5) % 23 === 0) return 'ERROR CORRECTING';
    return this.stage().nodeStatus;
  }

  /** Starts the show. The real work is a single public balance lookup. */
  start(address: string, runMs = 30_000): void {
    this.reset();
    this.runMs = runMs;
    this.address.set(address.trim());
    this.phase.set('provisioning');

    const lookup = this.balances.lookup(address).then(
      (r) => this.result.set(r),
      (e: unknown) => this.error.set(e instanceof Error ? e.message : String(e)),
    );
    void lookup;

    const lines = buildProgramLines(this.nodes);
    let shown = 0;
    const provisioning = setInterval(() => {
      shown++;
      this.program.set(lines.slice(0, shown).join('\n'));
      if (shown >= lines.length) {
        clearInterval(provisioning);
        this.run();
      }
    }, 110);
    this.timers.push(provisioning);
  }

  reset(): void {
    this.timers.forEach(clearInterval);
    this.timers = [];
    this.phase.set('idle');
    this.program.set(null);
    this.progress.set(0);
    this.logs.set([]);
    this.result.set(null);
    this.error.set(null);
    this.elapsedMs.set(0);
  }

  private run(): void {
    this.phase.set('running');
    const started = Date.now();
    let nextLog = 0;
    const tick = setInterval(() => {
      const elapsed = Date.now() - started;
      this.elapsedMs.set(elapsed);
      // hold at 99% until the ledger answers
      const target = Math.min(1, elapsed / this.runMs);
      const ready = this.result() !== null || this.error() !== null;
      this.progress.set(ready ? target : Math.min(target, 0.99));

      while (nextLog < LOG_LINES.length && LOG_LINES[nextLog][0] <= this.progress()) {
        this.log(LOG_LINES[nextLog][1]);
        nextLog++;
      }

      if (this.progress() >= 1) {
        clearInterval(tick);
        if (this.error()) {
          this.log(`FATAL: ledger sync failed (${this.error()})`);
          this.phase.set('error');
        } else {
          this.log('ledger decrypted. balance revealed.');
          this.phase.set('done');
        }
      }
    }, 100);
    this.timers.push(tick);
  }

  private log(line: string): void {
    const t = (this.elapsedMs() / 1000).toFixed(2).padStart(6, '0');
    this.logs.update((l) => [...l, `[${t}s] ${line}`]);
  }
}
