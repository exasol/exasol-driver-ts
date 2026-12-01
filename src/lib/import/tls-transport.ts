import { createHash, X509Certificate } from 'node:crypto';
import * as net from 'node:net';
import * as tls from 'node:tls';
import selfsigned from 'selfsigned';

// [impl->dsn~runtime-csv-import-file-stream~1]
export interface AdHocCertificate {
  key: string;
  cert: string;
  fingerprint: string;
}

export async function generateAdHocCertificate(): Promise<AdHocCertificate> {
  const notBeforeDate = new Date();
  const notAfterDate = new Date(notBeforeDate);
  notAfterDate.setFullYear(notAfterDate.getFullYear() + 1);
  const result = await selfsigned.generate([{ name: 'commonName', value: 'exasol-driver-ts' }], {
    keyType: 'rsa',
    keySize: 2048,
    algorithm: 'sha256',
    notBeforeDate,
    notAfterDate,
  });
  const publicKeyDer = new X509Certificate(result.cert).publicKey.export({ type: 'spki', format: 'der' });
  const fingerprint = `sha256//${createHash('sha256').update(publicKeyDer).digest('base64')}`;
  return { key: result.private, cert: result.cert, fingerprint };
}

export function wrapWithTls(socket: net.Socket, key: string, cert: string): tls.TLSSocket {
  return new tls.TLSSocket(socket, { isServer: true, key, cert });
}
