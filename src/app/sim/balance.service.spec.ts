import { TestBed } from '@angular/core/testing';
import { BalanceService, looksLikeBitcoinAddress } from './balance.service';

describe('looksLikeBitcoinAddress', () => {
  it('accepts legacy, P2SH, SegWit and Taproot addresses', () => {
    expect(looksLikeBitcoinAddress('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')).toBe(true);
    expect(looksLikeBitcoinAddress('3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy')).toBe(true);
    expect(looksLikeBitcoinAddress('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq')).toBe(true);
    expect(looksLikeBitcoinAddress('bc1p5d7rjq7g6rdk2yhzks9smlaqtedr4dekq08ge8ztwac72sfr9rusxg3297')).toBe(true);
  });

  it('rejects junk', () => {
    expect(looksLikeBitcoinAddress('')).toBe(false);
    expect(looksLikeBitcoinAddress('hello world')).toBe(false);
    expect(looksLikeBitcoinAddress('0x52908400098527886E0F7030069857D2E4169EE7')).toBe(false);
  });
});

describe('BalanceService', () => {
  afterEach(() => vi.restoreAllMocks());

  it('computes the confirmed plus unconfirmed balance', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) =>
      String(url).endsWith('/v1/prices')
        ? new Response(JSON.stringify({ USD: 100000 }))
        : new Response(JSON.stringify({
            chain_stats: { funded_txo_sum: 5_000_000, spent_txo_sum: 1_000_000, tx_count: 3 },
            mempool_stats: { funded_txo_sum: 250_000, spent_txo_sum: 0, tx_count: 1 },
          })),
    );
    const r = await TestBed.inject(BalanceService).lookup(' 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa ');
    expect(r).toEqual({ address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', sats: 4_250_000, txCount: 4, usdPrice: 100000 });
  });
});
