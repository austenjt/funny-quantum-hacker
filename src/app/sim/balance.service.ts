import { Injectable } from '@angular/core';

export interface BalanceResult {
  address: string;
  sats: number;
  txCount: number;
  usdPrice: number | null;
}

const BASE58 = /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/;
const BECH32 = /^(bc1)[02-9ac-hj-np-z]{11,71}$/;

/** Loose format check for mainnet Bitcoin addresses (legacy, P2SH, SegWit and Taproot). */
export function looksLikeBitcoinAddress(raw: string): boolean {
  const a = raw.trim();
  return BASE58.test(a) || BECH32.test(a.toLowerCase());
}

/** Reads an address's public balance from the mempool.space REST API. Nothing secret is involved. */
@Injectable({ providedIn: 'root' })
export class BalanceService {
  private readonly api = 'https://mempool.space/api';

  async lookup(address: string): Promise<BalanceResult> {
    const addr = address.trim();
    const res = await fetch(`${this.api}/address/${encodeURIComponent(addr)}`);
    if (!res.ok) {
      throw new Error(`mempool.space answered ${res.status}`);
    }
    const data = await res.json();
    const chain = data.chain_stats ?? {};
    const pool = data.mempool_stats ?? {};
    const sats =
      (chain.funded_txo_sum ?? 0) - (chain.spent_txo_sum ?? 0) +
      (pool.funded_txo_sum ?? 0) - (pool.spent_txo_sum ?? 0);
    const txCount = (chain.tx_count ?? 0) + (pool.tx_count ?? 0);
    return { address: addr, sats, txCount, usdPrice: await this.usdPrice() };
  }

  private async usdPrice(): Promise<number | null> {
    try {
      const res = await fetch(`${this.api}/v1/prices`);
      if (!res.ok) return null;
      const p = await res.json();
      return typeof p.USD === 'number' ? p.USD : null;
    } catch {
      return null;
    }
  }
}
