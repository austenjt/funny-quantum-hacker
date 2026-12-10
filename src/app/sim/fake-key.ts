/**
 * A decorative "private key": 64 random hex characters from the browser's random generator.
 * It has no connection to the address being "cracked"; it is just noise shaped like a key.
 */
export function fakePrivateKey(randomBytes: (n: number) => Uint8Array = defaultRandomBytes): string {
  return Array.from(randomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');
}

function defaultRandomBytes(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n));
}
