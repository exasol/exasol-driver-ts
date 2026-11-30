import { Pool } from 'generic-pool';
import { ExasolPool, rejectNextWaitingClient } from './exasol-pool';
import { ILogger } from './logger/logger';

const createLogger = (): jest.Mocked<ILogger> => ({
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  log: jest.fn(),
  debug: jest.fn(),
  trace: jest.fn(),
});
import { createMockWebsocketFactory, MultiHostMockWebsocketFactory } from './mock-socket';

const CONNECTION_REFUSED_ERROR =
  "E-EDJS-42: Could not connect to Exasol. Tried '1' host(s): 'wss://exasol1:8563: E-EDJS-16: Socket error: 'connection refused''. Check that the hosts are reachable and the port is correct.";

describe('exasolPool', () => {
  // [utest->dsn~runtime-pool-async-disposal~1]
  it('should drain and clear the pool when disposed with await using', async () => {
    const pool = new ExasolPool(createMockWebsocketFactory().factory, { accessToken: 'access-token' });
    const drain = jest.spyOn(pool, 'drain').mockResolvedValue();
    const clear = jest.spyOn(pool, 'clear').mockResolvedValue();

    {
      await using managedPool = pool;
      expect(managedPool).toBe(pool);
    }

    expect(drain.mock.invocationCallOrder[0]).toBeLessThan(clear.mock.invocationCallOrder[0]);
    expect(clear).toHaveBeenCalledTimes(1);
  });

  // [utest->dsn~runtime-pool-create-failure~1]
  describe('when a driver cannot be created', () => {
    it('rejects the query with the connection error instead of retrying', async () => {
      const factory = new MultiHostMockWebsocketFactory({}, 'error');
      const pool = new ExasolPool(factory.factory, { accessToken: 'access-token', host: 'exasol1' });

      await expect(pool.query('select 1')).rejects.toThrow(CONNECTION_REFUSED_ERROR);
      expect(factory.urls).toEqual(['wss://exasol1:8563']);
    });

    it('rejects every waiting query and tries again for later queries', async () => {
      const factory = new MultiHostMockWebsocketFactory({}, 'error');
      const pool = new ExasolPool(factory.factory, { accessToken: 'access-token', host: 'exasol1', maximumPoolSize: 1 });

      const results = await Promise.allSettled([pool.query('select 1'), pool.query('select 1')]);
      expect(results).toEqual([
        { status: 'rejected', reason: new Error(CONNECTION_REFUSED_ERROR) },
        { status: 'rejected', reason: new Error(CONNECTION_REFUSED_ERROR) },
      ]);

      await expect(pool.query('select 1')).rejects.toThrow(CONNECTION_REFUSED_ERROR);
      expect(factory.urls).toHaveLength(3);
    });

    // [utest->dsn~runtime-login-error~1]
    it('rejects the query with the login error when the login fails', async () => {
      const factory = new MultiHostMockWebsocketFactory({}, 'open');
      const pool = new ExasolPool(factory.factory, { accessToken: 'rejected-token', host: 'exasol1' });

      await expect(pool.query('select 1')).rejects.toMatchObject({
        message: "E-EDJS-51: Login failed: code: '08004', message: 'authentication failed'",
        sqlCode: '08004',
        text: 'authentication failed',
      });
    });

    it('rejects a query when the certificate mode is not supported in browsers', async () => {
      const factory = new MultiHostMockWebsocketFactory({}, 'open');
      const pool = new ExasolPool(factory.factory, { accessToken: 'access-token', host: 'exasol1/nocertcheck' });

      await expect(pool.query('select 1')).rejects.toThrow(
        'E-EDJS-45: Certificate fingerprints and disabled server certificate validation are not supported in browsers.',
      );
      expect(factory.urls).toEqual([]);
    });

    it('warns when the internal queue of generic-pool is not available', () => {
      const logger = createLogger();
      const error = new Error('connection failed');

      rejectNextWaitingClient({} as Pool<unknown>, error, logger);

      expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('unsupported generic-pool version'), error);
    });

    it('rejects the oldest waiting request of generic-pool', () => {
      const logger = createLogger();
      const error = new Error('connection failed');
      const request = { reject: jest.fn() };
      const pool = { _waitingClientsQueue: { dequeue: () => request } } as unknown as Pool<unknown>;

      rejectNextWaitingClient(pool, error, logger);

      expect(request.reject).toHaveBeenCalledWith(error);
      expect(logger.warn).not.toHaveBeenCalled();
    });

    it('creates a driver again after a failure', async () => {
      let fail = true;
      const factory = new MultiHostMockWebsocketFactory({}, 'open');
      const pool = new ExasolPool((url, options) => {
        if (fail) {
          throw new Error('unreachable');
        }
        return factory.factory(url, options);
      }, { accessToken: 'access-token', host: 'exasol1' });

      await expect(pool.query('select 1')).rejects.toThrow(
        "E-EDJS-42: Could not connect to Exasol. Tried '1' host(s): 'wss://exasol1:8563: unreachable'. Check that the hosts are reachable and the port is correct.",
      );
      fail = false;
      await expect(pool.query('select 1')).resolves.toBeDefined();
      await pool.drain();
      await pool.clear();
    });
  });
});
