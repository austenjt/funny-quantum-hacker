import { fakePrivateKey } from './fake-key';

describe('fakePrivateKey', () => {
  it('is 64 lowercase hex characters', () => {
    expect(fakePrivateKey()).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is different every time', () => {
    expect(fakePrivateKey()).not.toBe(fakePrivateKey());
  });

  it('pads each byte to two characters', () => {
    expect(fakePrivateKey((n) => new Uint8Array(n).fill(10))).toBe('0a'.repeat(32));
  });
});
