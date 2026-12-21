import { TextDecoder as NodeTextDecoder } from 'util';
import { ExaError } from './error-reporting';
import { ErrInvalidValuesCount, LoginError, newMalformedWebsocketResponseError, newMissingExceptionError, newSocketClosedError, newSocketError } from './errors';

describe('errors (Node)', () => {
  beforeAll(() => {
    if (!globalThis.TextDecoder) {
      Object.defineProperty(globalThis, 'TextDecoder', { value: NodeTextDecoder });
    }
  });

  describe('LoginError', () => {
    it('is an ExaError with the SQL code and text of the exception', () => {
      const error = new LoginError({ sqlCode: '08004', text: 'authentication failed' });
      expect(error).toBeInstanceOf(ExaError);
      expect(error).toBeInstanceOf(LoginError);
      expect(error).toMatchObject({
        name: 'ExaError',
        message: "E-EDJS-51: Login failed: code: '08004', message: 'authentication failed'",
        sqlCode: '08004',
        text: 'authentication failed',
      });
    });
  });

  describe('newMissingExceptionError', () => {
    it('creates a new error for every failure', () => {
      const error = newMissingExceptionError();
      expect(error.message).toBe('E-EDJS-27: Received error response with missing exception details.');
      expect(newMissingExceptionError()).not.toBe(error);
    });
  });

  describe('newSocketError', () => {
    it('preserves the message from a Node WebSocket Error', () => {
      expect(newSocketError(new Error('certificate has expired')).message).toBe(
        "E-EDJS-16: Socket error: 'certificate has expired'",
      );
    });

    it('preserves the message from a browser WebSocket ErrorEvent', () => {
      const errorEvent = { message: 'WebSocket connection failed' };

      expect(newSocketError(errorEvent).message).toBe(
        "E-EDJS-16: Socket error: 'WebSocket connection failed'",
      );
    });

    it('serializes causes without a message', () => {
      expect(newSocketError({ code: 'ECONNREFUSED' }).message).toBe(
        "E-EDJS-16: Socket error: '{\"code\":\"ECONNREFUSED\"}'",
      );
    });

    it('reports the code and the inner errors of an aggregate socket error', () => {
      const aggregate = Object.assign(
        new AggregateError([new Error('connect ECONNREFUSED ::1:1'), new Error('connect ECONNREFUSED 127.0.0.1:1')], ''),
        { code: 'ECONNREFUSED' },
      );

      expect(newSocketError({ message: '', error: aggregate }).message).toBe(
        "E-EDJS-16: Socket error: 'ECONNREFUSED: connect ECONNREFUSED ::1:1; connect ECONNREFUSED 127.0.0.1:1'",
      );
    });

    it('joins the inner errors of an aggregate socket error without a code', () => {
      const aggregate = new AggregateError([new Error('inner: one'), new Error('inner: two')], '');

      expect(newSocketError(aggregate).message).toBe("E-EDJS-16: Socket error: 'inner: one; inner: two'");
    });

    it('reports the code of a nested socket error without a message', () => {
      const cause = { message: '', error: Object.assign(new Error(''), { code: 'ECONNRESET' }) };

      expect(newSocketError(cause).message).toBe("E-EDJS-16: Socket error: 'ECONNRESET'");
    });

    it('keeps a non-empty message even when the cause carries an aggregate error', () => {
      const aggregate = new AggregateError([new Error('inner: one')], '');

      expect(newSocketError({ message: 'top-level message', error: aggregate }).message).toBe(
        "E-EDJS-16: Socket error: 'top-level message'",
      );
    });
  });

  it('explains how many values a prepared statement accepts', () => {
    expect(ErrInvalidValuesCount.message).toBe(
      'E-EDJS-4: Invalid number of values for prepared statement. Pass the values row by row, one per parameter: ' +
        'the number of values must be a positive multiple of the number of parameters, or zero for a statement without parameters.',
    );
  });

  it('identifies malformed WebSocket response frames', () => {
    expect(newMalformedWebsocketResponseError().message).toBe('E-EDJS-38: Malformed WebSocket response.');
  });

  // [utest->dsn~runtime-inflight-websocket-failure~1]
  describe('newSocketClosedError', () => {
    it('preserves the WebSocket close code and reason', () => {
      expect(newSocketClosedError({ code: 1006, reason: 'connection lost' }).message).toBe(
        "E-EDJS-36: Socket closed: code '1006', reason 'connection lost'.",
      );
    });

    it('decodes a Uint8Array close reason as UTF-8 text', () => {
      expect(newSocketClosedError({ code: 1006, reason: new Uint8Array([99, 108, 111, 115, 101, 100]) }).message).toBe(
        "E-EDJS-36: Socket closed: code '1006', reason 'closed'.",
      );
    });

    it('uses safe fallback details when the close event is incomplete', () => {
      expect(newSocketClosedError({ code: 1006 }).message).toBe(
        "E-EDJS-36: Socket closed: code 'unknown', reason 'not provided'.",
      );
    });
  });
});
