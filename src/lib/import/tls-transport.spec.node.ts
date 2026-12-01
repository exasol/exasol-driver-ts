import { createHash, X509Certificate } from 'node:crypto';
import * as tls from 'node:tls';
import { PassThrough } from 'node:stream';
import { generateAdHocCertificate, wrapWithTls } from './tls-transport';

// [utest->dsn~runtime-ad-hoc-tunnel-tls-certificate~1]
describe('tls-transport', () => {
  describe('generateAdHocCertificate', () => {
    it('generates a self-signed 2048-bit RSA certificate and its SPKI fingerprint', async () => {
      const result = await generateAdHocCertificate();
      const cert = new X509Certificate(result.cert);
      const publicKeyDer = cert.publicKey.export({ type: 'spki', format: 'der' });

      expect(result.key).toContain('BEGIN PRIVATE KEY');
      expect(cert.publicKey.asymmetricKeyDetails?.modulusLength).toBe(2048);
      expect(cert.verify(cert.publicKey)).toBe(true);
      expect(result.fingerprint).toBe(`sha256//${createHash('sha256').update(publicKeyDer).digest('base64')}`);
    });

    it('generates unique certificates on each call', async () => {
      const first = await generateAdHocCertificate();
      const second = await generateAdHocCertificate();

      expect(first.fingerprint).not.toEqual(second.fingerprint);
    });
  });

  describe('wrapWithTls', () => {
    it('returns a TLSSocket instance', async () => {
      const { key, cert } = await generateAdHocCertificate();
      const mockSocket = new PassThrough() as unknown as import('node:net').Socket;

      const tlsSocket = wrapWithTls(mockSocket, key, cert);

      expect(tlsSocket).toBeInstanceOf(tls.TLSSocket);
      tlsSocket.destroy();
    });
  });
});
