import { NodeRSA } from 'node-rsa';
import { encryptPassword } from './login-encryption';

// [utest->dsn~runtime-connect-basic-authentication~1]
describe('login encryption', () => {
  const key = new NodeRSA({ b: 1024 });
  key.setOptions({ encryptionScheme: 'pkcs1' });
  const components = key.exportKey('components-public') as { n: Uint8Array; e: number | Uint8Array };
  const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  const modulus = hex(components.n);
  const exponent = typeof components.e === 'number' ? components.e.toString(16) : hex(components.e);

  it.each([
    ['password', '70617373776f7264'],
    ['páss', '70e17373'],
    ['', ''],
  ])('encrypts the legacy password bytes for %s with PKCS#1 v1.5', (password, expectedHex) => {
    const ciphertext = encryptPassword(password, modulus, exponent);

    expect(ciphertext).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
    expect(hex(key.decrypt(ciphertext, 'buffer') as Uint8Array)).toBe(expectedHex);
  });

  it.each([
    ['modulus', 'zz', exponent],
    ['exponent', modulus, '0z'],
  ])('rejects invalid hexadecimal in the %s', (_component, invalidModulus, invalidExponent) => {
    expect(() => encryptPassword('password', invalidModulus, invalidExponent)).toThrow(
      'Invalid hexadecimal RSA key component',
    );
  });
});
