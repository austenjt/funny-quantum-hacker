import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { RenderNode, createLibrary, defineComponent } from '@openuidev/angular-lang';
import { z } from 'zod/v4';
import { SimulationService } from '../sim/simulation.service';
import { rollFailures } from '../sim/qubit-failures';
import { fakePrivateKey } from '../sim/fake-key';

/*
 * The dashboard's building blocks, defined as an OpenUI component library. The page describes
 * the dashboard in OpenUI Lang (see sim/program.ts) and <openui-renderer> turns it into these
 * components. Live numbers come from SimulationService.
 */

// ---------- Dashboard (root) ----------
const dashboardSchema = z.object({
  header: z.unknown(),
  grid: z.unknown(),
  log: z.unknown(),
  reveal: z.unknown(),
});
@Component({
  selector: 'qh-dashboard',
  imports: [RenderNode],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="dash">
      <openui-render-node [value]="props().header" />
      <openui-render-node [value]="props().reveal" />
      <openui-render-node [value]="props().grid" />
      <openui-render-node [value]="props().log" />
    </section>
  `,
  styles: [`.dash { display: flex; flex-direction: column; gap: 1.25rem; }`],
})
class DashboardView {
  readonly props = input.required<z.infer<typeof dashboardSchema>>();
}

// ---------- Cluster header ----------
const headerSchema = z.object({
  title: z.string(),
  nodes: z.number(),
  physicalQubits: z.number(),
  logicalQubits: z.number(),
  toffoliGates: z.number(),
});
@Component({
  selector: 'qh-cluster-header',
  imports: [DecimalPipe, PercentPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="hdr">
      <div class="title">
        <span class="dot" [class.live]="sim.phase() === 'running'"></span>
        {{ props().title }}
      </div>
      <div class="stage">{{ stageLabel() }}</div>
      <div class="bar"><div class="fill" [style.width.%]="sim.progress() * 100"></div></div>
      <dl class="stats">
        <div><dt>QPUs online</dt><dd>{{ props().nodes }}</dd></div>
        <div><dt>Physical qubits</dt><dd>{{ props().physicalQubits | number }}</dd></div>
        <div><dt>Logical qubits</dt><dd>{{ props().logicalQubits | number }}</dd></div>
        <div><dt>Toffoli gates</dt><dd>{{ sim.gatesExecuted() | number }} / {{ props().toffoliGates | number }}</dd></div>
        <div><dt>Progress</dt><dd>{{ sim.progress() | percent: '1.1-1' }}</dd></div>
        <div><dt>Elapsed</dt><dd>{{ sim.elapsedMs() / 1000 | number: '1.1-1' }} s</dd></div>
      </dl>
    </header>
  `,
  styles: [`
    .hdr { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 1rem 1.25rem; }
    .title { font-family: var(--mono); font-size: 1.05rem; letter-spacing: .08em; color: var(--accent); display: flex; align-items: center; gap: .6rem; }
    .dot { width: 10px; height: 10px; border-radius: 50%; background: #555; }
    .dot.live { background: var(--ok); box-shadow: 0 0 10px var(--ok); animation: pulse 1s infinite; }
    .stage { margin: .5rem 0; color: var(--muted); font-family: var(--mono); font-size: .9rem; min-height: 1.2em; }
    .bar { height: 6px; background: #0b1220; border-radius: 3px; overflow: hidden; }
    .fill { height: 100%; background: linear-gradient(90deg, var(--accent), var(--ok)); transition: width .1s linear; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: .75rem; margin: 1rem 0 0; }
    dt { font-size: .7rem; text-transform: uppercase; letter-spacing: .1em; color: var(--muted); }
    dd { margin: .15rem 0 0; font-family: var(--mono); font-size: 1rem; }
    @keyframes pulse { 50% { opacity: .35; } }
  `],
})
class ClusterHeaderView {
  readonly props = input.required<z.infer<typeof headerSchema>>();
  protected readonly sim = inject(SimulationService);
  protected readonly stageLabel = computed(() => {
    switch (this.sim.phase()) {
      case 'provisioning': return 'Provisioning theoretical QPUs ...';
      case 'done': return 'Complete. Private key recovered.';
      case 'error': return 'Run aborted: cluster decohered.';
      default: return this.sim.stage().label + ' ...';
    }
  });
}

// ---------- Node grid ----------
const gridSchema = z.object({ nodes: z.array(z.unknown()) });
@Component({
  selector: 'qh-node-grid',
  imports: [RenderNode],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="grid"><openui-render-node [value]="props().nodes" /></div>`,
  styles: [`.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: .9rem; }`],
})
class NodeGridView {
  readonly props = input.required<z.infer<typeof gridSchema>>();
}

// ---------- One quantum computer ----------
const nodeSchema = z.object({
  index: z.number(),
  name: z.string(),
  physicalQubits: z.number(),
  logicalQubits: z.number(),
  model: z.string(),
});
@Component({
  selector: 'qh-quantum-node',
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="node" [class.busy]="busy()" [class.done]="sim.phase() === 'done'">
      <div class="top">
        <span class="id">QPU-{{ props().index < 10 ? '0' : '' }}{{ props().index }}</span>
        <span class="model">{{ props().model }}</span>
      </div>
      <div class="cryostat" aria-hidden="true">
        <i></i><i></i><i></i><i></i><i></i>
      </div>
      <h3>{{ props().name }}</h3>
      <div class="qubits">{{ props().physicalQubits | number }} <small>qubits</small></div>
      <div class="logical">{{ props().logicalQubits }} logical</div>
      <div class="lattice" aria-hidden="true">
        @for (c of cells; track c.i) {
          <span
            [class.on]="c.i < lit()"
            [class.bad]="failed()[c.i]"
            [style.animation-delay.ms]="c.delay"
            [style.animation-duration.ms]="c.dur"
          ></span>
        }
      </div>
      <div class="bar"><div class="fill" [style.width.%]="pct()"></div></div>
      <div class="status">{{ status() }} <span>{{ pct() | number: '1.0-0' }}%</span></div>
    </article>
  `,
  styles: [`
    .node { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: .8rem; animation: boot .5s ease-out; }
    .node.busy { border-color: rgba(110, 231, 255, .45); box-shadow: 0 0 18px rgba(110, 231, 255, .12); }
    .node.done { border-color: rgba(74, 222, 128, .55); }
    .top { display: flex; justify-content: space-between; font-family: var(--mono); font-size: .7rem; color: var(--muted); }
    .cryostat { display: flex; flex-direction: column; align-items: center; gap: 3px; margin: .6rem 0 .4rem; }
    .cryostat i { display: block; height: 6px; border-radius: 3px; background: linear-gradient(90deg, #8a6a1f, #f5d27a, #8a6a1f); }
    .cryostat i:nth-child(1) { width: 70%; } .cryostat i:nth-child(2) { width: 58%; }
    .cryostat i:nth-child(3) { width: 46%; } .cryostat i:nth-child(4) { width: 34%; }
    .cryostat i:nth-child(5) { width: 20%; }
    .busy .cryostat i { animation: glow 1.6s infinite; }
    h3 { margin: 0; text-align: center; font-size: 1.15rem; letter-spacing: .04em; }
    .qubits { text-align: center; font-family: var(--mono); font-size: 1.25rem; color: var(--accent); }
    .qubits small { font-size: .7rem; color: var(--muted); }
    .logical { text-align: center; font-size: .7rem; color: var(--muted); margin-bottom: .4rem; }
    .lattice { display: grid; grid-template-columns: repeat(12, 1fr); gap: 2px; margin-bottom: .5rem; }
    .lattice span { aspect-ratio: 1; border-radius: 50%; background: #1d2a44; }
    .lattice span.on { background: #2b5f7a; }
    .busy .lattice span.on { animation-name: flick; animation-iteration-count: infinite; }
    .done .lattice span.on { background: var(--ok); opacity: .6; }
    .node .lattice span.on.bad { background: #ef4444; box-shadow: 0 0 5px #ef4444; animation: none; opacity: 1; }
    .bar { height: 4px; background: #0b1220; border-radius: 2px; overflow: hidden; }
    .fill { height: 100%; background: var(--accent); transition: width .1s linear; }
    .done .fill { background: var(--ok); }
    .status { display: flex; justify-content: space-between; font-family: var(--mono); font-size: .68rem; margin-top: .35rem; color: var(--muted); }
    @keyframes flick { 0%, 100% { background: #2b5f7a; } 50% { background: var(--accent); box-shadow: 0 0 4px var(--accent); } }
    @keyframes glow { 50% { filter: brightness(1.5); } }
    @keyframes boot { from { opacity: 0; transform: translateY(8px) scale(.97); } }
  `],
})
class QuantumNodeView {
  readonly props = input.required<z.infer<typeof nodeSchema>>();
  protected readonly sim = inject(SimulationService);
  protected readonly cells = Array.from({ length: 36 }, (_, i) => ({
    i,
    delay: (i * 137) % 1500,
    dur: 500 + ((i * 89) % 900),
  }));
  protected readonly pct = computed(() => this.sim.nodeProgress(this.props().index) * 100);
  protected readonly status = computed(() => this.sim.nodeStatus(this.props().index));
  protected readonly busy = computed(() => this.sim.phase() === 'running');
  /** Dots light up with progress; each new dot has a 1% chance to come up red (a failed qubit). */
  protected readonly lit = computed(() => Math.floor((this.pct() / 100) * this.cells.length));
  protected readonly failed = signal<boolean[]>([]);

  constructor() {
    effect(() => {
      const lit = this.lit();
      this.failed.update((prev) => rollFailures(prev, lit));
    });
  }
}

// ---------- Job log ----------
const logSchema = z.object({ title: z.string() });
@Component({
  selector: 'qh-job-log',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="log">
      <div class="t">{{ props().title }}</div>
      <pre>@for (line of sim.logs(); track $index) {<span>{{ line }}</span>
}<span class="cursor">_</span></pre>
    </section>
  `,
  styles: [`
    .log { background: #05080f; border: 1px solid var(--line); border-radius: 12px; padding: .75rem 1rem; }
    .t { font-size: .7rem; text-transform: uppercase; letter-spacing: .1em; color: var(--muted); margin-bottom: .4rem; }
    pre { margin: 0; font-family: var(--mono); font-size: .78rem; color: #9be79b; white-space: pre-wrap; max-height: 16rem; overflow: auto; }
    .cursor { animation: blink 1s steps(1) infinite; }
    @keyframes blink { 50% { opacity: 0; } }
  `],
})
class JobLogView {
  readonly props = input.required<z.infer<typeof logSchema>>();
  protected readonly sim = inject(SimulationService);
}

// ---------- Balance reveal ----------
const revealSchema = z.object({ title: z.string() });
@Component({
  selector: 'qh-balance-reveal',
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (sim.phase() === 'done' && sim.result(); as r) {
      <section class="reveal">
        <div class="t">{{ props().title }} // access granted</div>
        <div class="addr">{{ r.address }}</div>
        <div class="btc">{{ r.sats / 100000000 | number: '1.8-8' }} <span>BTC</span></div>
        @if (r.usdPrice) {
          <div class="usd">about {{ (r.sats / 100000000) * r.usdPrice | number: '1.2-2' }} USD</div>
        }
        <div class="meta">{{ r.sats | number }} sats across {{ r.txCount | number }} transactions</div>
        <div class="key"><div class="kl">private key recovered</div><code>{{ key }}</code></div>
      </section>
    } @else if (sim.phase() === 'error') {
      <section class="reveal err">
        <div class="t">{{ props().title }} // failed</div>
        <div class="meta">The cluster decohered before the ledger could be read: {{ sim.error() }}</div>
      </section>
    }
  `,
  styles: [`
    .reveal { border: 1px solid var(--ok); border-radius: 12px; padding: 1.25rem; text-align: center;
      background: radial-gradient(circle at 50% 0, rgba(74, 222, 128, .18), transparent 70%), var(--panel); animation: pop .6s ease-out; }
    .err { border-color: #f87171; }
    .t { font-family: var(--mono); font-size: .75rem; letter-spacing: .12em; text-transform: uppercase; color: var(--ok); }
    .err .t { color: #f87171; }
    .addr { font-family: var(--mono); font-size: .8rem; color: var(--muted); word-break: break-all; margin: .4rem 0; }
    .btc { font-family: var(--mono); font-size: clamp(1.8rem, 6vw, 3rem); color: #fbbf24; text-shadow: 0 0 18px rgba(251, 191, 36, .35); }
    .btc span { font-size: .5em; }
    .usd { font-size: 1.1rem; }
    .meta { color: var(--muted); font-size: .85rem; margin-top: .3rem; }
    .key { font-family: var(--mono); font-size: .75rem; margin-top: .75rem; color: var(--muted); }
    .kl { text-transform: uppercase; letter-spacing: .12em; font-size: .65rem; color: var(--ok); margin-bottom: .25rem; }
    .key code { color: #fca5a5; word-break: break-all; font-size: .85rem; }
    @keyframes pop { from { opacity: 0; transform: scale(.94); } }
  `],
})
class BalanceRevealView {
  readonly props = input.required<z.infer<typeof revealSchema>>();
  protected readonly sim = inject(SimulationService);
  /** Random noise shaped like a key, made once per run. Not derived from the address. */
  protected readonly key = fakePrivateKey();
}

export const quantumLibrary = createLibrary({
  root: 'Dashboard',
  components: [
    defineComponent({ name: 'Dashboard', description: 'Cluster dashboard layout', props: dashboardSchema, component: DashboardView }),
    defineComponent({ name: 'ClusterHeader', description: 'Cluster title and live totals', props: headerSchema, component: ClusterHeaderView }),
    defineComponent({ name: 'NodeGrid', description: 'Grid of quantum computers', props: gridSchema, component: NodeGridView }),
    defineComponent({ name: 'QuantumNode', description: 'One quantum computer', props: nodeSchema, component: QuantumNodeView }),
    defineComponent({ name: 'JobLog', description: 'Scrolling job log', props: logSchema, component: JobLogView }),
    defineComponent({ name: 'BalanceReveal', description: 'Revealed wallet balance', props: revealSchema, component: BalanceRevealView }),
  ],
});
