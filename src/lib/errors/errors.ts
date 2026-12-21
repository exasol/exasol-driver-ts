import { SQLException } from '../types';
import { ExaError, ExaErrorBuilder } from './error-reporting';

export const ErrInvalidConn = new ExaErrorBuilder('E-EDJS-1').message('Invalid connection.').error();
export const ErrNotConnected = new ExaErrorBuilder('E-EDJS-19').message('Not connected.').error();
export const newSocketError = (cause: unknown) => {
  return new ExaErrorBuilder('E-EDJS-16').message('Socket error: {{cause}}', getSocketErrorMessage(cause)).error();
};

export const newSocketClosedError = (cause: unknown) => {
  const { code, reason } = getSocketCloseDetails(cause);
  return new ExaErrorBuilder('E-EDJS-36').message('Socket closed: code {{code}}, reason {{reason}}.', code, reason).error();
};

/**
 * Describes an error that has no message of its own, using its code and the errors it aggregates, e.g. the
 * `AggregateError` that Node.js reports for a host name that resolves to both an IPv4 and an IPv6 address.
 */
const describeSocketErrorDetails = (error: unknown): string => {
  if (typeof error === 'string') {
    return error;
  }
  if (typeof error !== 'object' || error === null) {
    return '';
  }
  const { code, errors, message } = error as { code?: unknown; errors?: unknown; message?: unknown };
  if (typeof message === 'string' && message !== '') {
    return message;
  }
  const inner = Array.isArray(errors) ? errors.map(describeSocketErrorDetails).filter((entry) => entry !== '') : [];
  if (inner.length > 0) {
    return typeof code === 'string' && code !== '' ? `${code}: ${inner.join('; ')}` : inner.join('; ');
  }
  return typeof code === 'string' ? code : '';
};

const getSocketErrorMessage = (cause: unknown): string => {
  if (cause instanceof Error && cause.message !== '') {
    return cause.message;
  }
  if (typeof cause === 'object' && cause !== null) {
    const { error, errors, message } = cause as { error?: unknown; errors?: unknown; message?: unknown };
    if (typeof message === 'string' && message !== '') {
      return message;
    }
    if (Array.isArray(errors)) {
      return describeSocketErrorDetails(cause);
    }
    const nested = describeSocketErrorDetails(error);
    if (nested !== '') {
      return nested;
    }
  }
  if (cause instanceof Event) {
    return `Event type ${cause.type}: ${JSON.stringify(cause)}`;
  }
  try {
    return JSON.stringify(cause) ?? String(cause);
  } catch {
    return String(cause);
  }
};

const getSocketCloseDetails = (cause: unknown): { code: string | number; reason: string } => {
  if (typeof cause === 'object' && cause !== null && 'code' in cause && 'reason' in cause) {
    const { code, reason } = cause;
    if ((typeof code === 'number' || typeof code === 'string') && (typeof reason === 'string' || reason instanceof Uint8Array)) {
      return { code, reason: typeof reason === 'string' ? reason : new TextDecoder().decode(reason) };
    }
  }
  return { code: 'unknown', reason: 'not provided' };
};
export const ErrClosed = new ExaErrorBuilder('E-EDJS-2').message('Connection was closed.').error();
export const ErrMalformedData = new ExaErrorBuilder('E-EDJS-3').message('Malformed result.').error();
export const ErrInvalidValuesCount = new ExaErrorBuilder('E-EDJS-4')
  .message('Invalid number of values for prepared statement.')
  .mitigation(
    'Pass the values row by row, one per parameter: the number of values must be a positive multiple of the number of parameters, or zero for a statement without parameters.',
  )
  .error();
export const ErrLoggerNil = new ExaErrorBuilder('E-EDJS-5')
  .message('Logger is undefined or null.')
  .mitigation('Set logger in ExasolDriver constructor.')
  .error();
export const ErrInvalidCredentials = new ExaErrorBuilder('E-EDJS-6').message('Invalid credentials.').error();
export const ErrJobAlreadyRunning = new ExaErrorBuilder('E-EDJS-7').message('Another query is already running.').error();

export const newPoolSizeErr = (max: number) => {
  return new ExaErrorBuilder('E-EDJS-8').message('Execution failed pool reached its limit from {{max}} parallel connections.', max).error();
};

export const newInvalidHostRangeLimits = (host: string) => {
  return new ExaErrorBuilder('E-EDJS-9').message('Invalid host range limits: {{host name}}.', host).error();
};

export const newSqlError = (exception: SQLException) => {
  return new ExaErrorBuilder('E-EDJS-25').message('SQL error: code: {{code}}, message: {{message}}', exception.sqlCode, exception.text).error();
}

/** Error for a login that Exasol rejected (`E-EDJS-51`). Keeps the SQL code and error text of the server. */
export class LoginError extends ExaError implements SQLException {
  public readonly sqlCode: string;
  public readonly text: string;

  constructor(exception: SQLException) {
    super(
      new ExaErrorBuilder('E-EDJS-51')
        .message('Login failed: code: {{code}}, message: {{message}}', exception.sqlCode, exception.text)
        .toString(),
    );
    this.sqlCode = exception.sqlCode;
    this.text = exception.text;
  }
}

export const GeneralSqlError = new ExaErrorBuilder('E-EDJS-26').message("Query failed with status 'error'.").error();
export const newMissingExceptionError = () =>
  new ExaErrorBuilder('E-EDJS-27').message('Received error response with missing exception details.').error();
/**
 * @deprecated The driver creates a new error per failure with {@link newMissingExceptionError} and no longer rejects
 * with this instance, so identity checks against it never match. Check for the code `E-EDJS-27` in the message instead.
 */
export const MissingExceptionError = newMissingExceptionError();

export const newInvalidReturnValueResultSet = new ExaErrorBuilder('E-EDJS-10')
  .message('Invalid result type.')
  .mitigation('Please use method query to execute sql')
  .error();

export const newInvalidReturnValueRowCount = new ExaErrorBuilder('E-EDJS-11')
  .message('Invalid result type.')
  .mitigation('Please use method execute instead of query')
  .error();

export const newMalformedWebsocketResponseError = () => new ExaErrorBuilder('E-EDJS-38').message('Malformed WebSocket response.').error();

export const newInvalidDsnError = (dsn: string) =>
  new ExaErrorBuilder('E-EDJS-39')
    .message('Invalid connection string {{dsn}}.', dsn)
    .mitigation('Use the format host[..range][/fingerprint][:port][,host...], e.g. exasol1..3:8563.')
    .error();

export const newTooManyDsnHostsError = (dsn: string, max: number) =>
  new ExaErrorBuilder('E-EDJS-43')
    .message('Connection string {{dsn}} expands to more than {{max}} hosts.', dsn, max)
    .mitigation('Check the host ranges in the connection string.')
    .error();

export const newConnectTimeoutError = (url: string, timeoutMs: number) =>
  new ExaErrorBuilder('E-EDJS-41').message('Opening WebSocket {{url}} timed out after {{timeout}} ms.', url, timeoutMs).error();

export const newLoginTimeoutError = (timeoutMs: number) =>
  new ExaErrorBuilder('E-EDJS-44').message('Login timed out after {{timeout}} ms.', timeoutMs).error();

export const newConnectionFailedError = (failures: Array<{ url: string; cause: unknown }>) =>
  new ExaErrorBuilder('E-EDJS-42')
    .message(
      'Could not connect to Exasol. Tried {{count}} host(s): {{failures}}.',
      failures.length,
      failures.map(({ url, cause }) => `${url}: ${cause instanceof Error ? cause.message : String(cause)}`).join('; '),
    )
    .mitigation('Check that the hosts are reachable and the port is correct.')
    .error();

export const newCertificateModeNotSupportedError = () =>
  new ExaErrorBuilder('E-EDJS-45')
    .message('Certificate fingerprints and disabled server certificate validation are not supported in browsers.')
    .mitigation('Remove the fingerprint from the connection string and do not set validateServerCertificate to false.')
    .mitigation('Use a server certificate that the browser trusts.')
    .error();

export const newFingerprintMismatchError = (host: string, expected: string, actual: string) =>
  new ExaErrorBuilder('E-EDJS-46')
    .message('Provided fingerprint {{expected}} did not match server fingerprint {{actual}} of host {{host}}.', expected, actual, host)
    .mitigation('Check the fingerprint in the connection string. It is the SHA-256 hash of the server certificate in hexadecimal.')
    .error();

export const newFingerprintNotVerifiableError = (host: string) =>
  new ExaErrorBuilder('E-EDJS-47')
    .message('Cannot verify the certificate fingerprint of host {{host}}: the WebSocket does not expose the server certificate.', host)
    .mitigation('Create the WebSocket with the ws package in the websocketFactory.')
    .error();

export const newInvalidFingerprintLengthError = (fingerprint: string, length: number) =>
  new ExaErrorBuilder('E-EDJS-48')
    .message(
      'Certificate fingerprint {{fingerprint}} in the connection string has {{length}} characters, but a SHA-256 fingerprint has 64 hexadecimal characters.',
      fingerprint,
      length,
    )
    .mitigation('Copy the complete SHA-256 fingerprint of the server certificate, or use nocertcheck to disable the certificate check.')
    .error();

export const newUntrustedServerCertificateError = (host: string, cause: string) =>
  new ExaErrorBuilder('E-EDJS-49')
    .message('Server certificate of host {{host}} is not trusted: {{cause}}.', host, cause)
    .mitigation('Use a server certificate from a trusted certificate authority that covers the host name.')
    .mitigation(
      'Alternatively add the SHA-256 fingerprint of the server certificate to the connection string as host/fingerprint, e.g. exasol1/<fingerprint>:8563.',
    )
    .error();

export const newIncompleteFetchError = (resultSetHandle: number, startPosition: number, expectedRows: number) =>
  new ExaErrorBuilder('E-EDJS-50')
    .message(
      'Fetching rows of result set {{resultSetHandle}} from position {{startPosition}} returned no rows, although up to {{expectedRows}} rows are expected.',
      resultSetHandle,
      startPosition,
      expectedRows,
    )
    .mitigation('Run the query again. If the error persists, report it to Exasol support.')
    .error();
