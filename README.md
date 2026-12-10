# QuantumCrack.btc (funny-quantum-hacker)

A joke site: paste a Bitcoin address, press **Start**, and watch a cluster of 24 "theoretical"
quantum computers (each named after a popular US girl's name from 1900-1929) pretend to run
Shor's algorithm against it. At the end it "reveals" the address's balance.

It is a parody. The cluster is a CSS/JS animation. The only real data is the address's **public**
balance, read from the [mempool.space REST API](https://mempool.space/docs/api/rest). No private
keys are ever derived, requested or handled.

## Why these numbers

The cluster is sized to the March 2026 Google Quantum AI estimate for breaking 256-bit elliptic
curve keys (ECDLP-256, used by Bitcoin), which Cloudflare cited when it moved its post-quantum
deadline to 2029:

- fewer than 1,200 to 1,450 logical qubits
- fewer than 500,000 physical superconducting qubits
- 70 to 90 million Toffoli gates, run time of minutes

The app shows 24 QPUs, 1,450 logical qubits, about 495,000 physical qubits and 70 million Toffoli
gates. Machines like these do not exist yet. Numbers live in `src/app/sim/cluster-data.ts`.

Sources:
- https://research.google/blog/safeguarding-cryptocurrency-by-disclosing-quantum-vulnerabilities-responsibly/
- https://blog.cloudflare.com/post-quantum-roadmap/

## OpenUI

The dashboard is built as an [OpenUI](https://github.com/thesysdev/openui) component library
(`@openuidev/angular-lang`, `src/app/openui/quantum-library.ts`). The app writes the dashboard as
an OpenUI Lang program (`src/app/sim/program.ts`) and streams it, line by line, into
`<openui-renderer>`, so the machines appear one at a time as the cluster "boots". No LLM is used.

`@openuidev/lang-core` sends pseudonymous install telemetry from its postinstall script. To turn it
off, install with `DO_NOT_TRACK=1 npm install` (or set `OPENUI_TELEMETRY_DISABLED=1`).

## Run

Requires Node 22+.

```bash
DO_NOT_TRACK=1 npm install
npm start          # http://localhost:4200
npm test           # Vitest unit tests
npm run build      # production build in dist/
```
