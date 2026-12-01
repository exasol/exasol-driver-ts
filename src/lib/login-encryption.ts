import { NodeRSA } from 'node-rsa';

function hexToBytes(hex: string): Uint8Array {
  const padded = hex.length % 2 === 0 ? hex : `0${hex}`;
  return Uint8Array.from(padded.match(/.{2}/g)?.map((byte) => Number.parseInt(byte, 16)) ?? []);
}

/** Encrypts password bytes in the format expected by Exasol's basic-auth login. */
export function encryptPassword(password: string, modulus: string, exponent: string): string {
  const publicKey = new NodeRSA();
  publicKey.importKey({ n: hexToBytes(modulus), e: hexToBytes(exponent) }, 'components-public');
  publicKey.setOptions({ encryptionScheme: 'pkcs1' });
  return publicKey.encrypt(password, 'base64', 'binary');
}
