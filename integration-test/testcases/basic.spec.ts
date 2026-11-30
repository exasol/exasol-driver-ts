import type { IntegrationConnectionConfig, IntegrationDriver, IntegrationTestRuntime, IntegrationWebsocketFactory } from './runtime';

// [itest->dsn~runtime-connect-basic-authentication~1]
// [itest->dsn~runtime-browser-websocket~2]
// [itest->dsn~runtime-node-websocket~2]
// [itest->dsn~decision-share-cross-runtime-integration-scenarios~1]
export const basicTests = (runtime: IntegrationTestRuntime) => {
  const { afterEach, beforeAll, beforeEach, describe, expect, test } = runtime.api;

  describe(runtime.name, () => {
    let connection: IntegrationConnectionConfig;
    let factory: IntegrationWebsocketFactory;
    let tmpDriver: IntegrationDriver | undefined;
    let schemaName = '';

    beforeAll(async () => { ({ connection, factory } = await runtime.database.setup()); });
    beforeEach(() => { schemaName = runtime.database.createSchemaName(); });

    test('Connect to DB', async () => {
      const driver = await openConnection();
      expect(driver).toBeDefined();
      await driver.close();
    });

    test('Connect to DB via URL', async () => {
      const driver = await openConnection(`wss://${connection.host}:${connection.port}`, 'invalidHost', 1);
      expect(driver).toBeDefined();
      await driver.close();
    });

    // [itest->dsn~runtime-login-error~1]
    test('rejects a wrong password with an error that keeps the SQL code and text', async () => {
      const driver = runtime.driver.create(factory, { ...connection, password: 'wrong password' });
      await expect(driver.connect()).rejects.toMatchObject({
        name: 'ExaError',
        message: "E-EDJS-51: Login failed: code: '08004', message: 'Connection exception - authentication failed.'",
        sqlCode: '08004',
        text: 'Connection exception - authentication failed.',
      });
      await driver.close();
    });

    // [itest->dsn~runtime-login-metadata~1]
    test('stores configured login metadata in the session table', async () => {
      const driver = runtime.driver.create(factory, {
        ...connection,
        clientName: 'exasol-driver-ts-integration-test',
        clientOs: 'configured operating system',
        clientOsUsername: 'configured user',
        clientRuntime: 'configured runtime',
      });
      await driver.connect();
      tmpDriver = driver;
      const session = await driver.query('SELECT CLIENT, DRIVER, OS_NAME, OS_USER FROM EXA_DBA_SESSIONS WHERE SESSION_ID = CURRENT_SESSION');
      expect(session.getRows()).toEqual([{
        CLIENT: 'exasol-driver-ts-integration-test 1',
        DRIVER: expect.stringMatching(runtime.driver.expectedName),
        OS_NAME: 'configured operating system',
        OS_USER: 'configured user',
      }]);
    });

    // [itest->dsn~runtime-login-metadata~1]
    test('stores default login metadata in the session table', async () => {
      const driver = runtime.driver.create(factory, connection);
      await driver.connect();
      tmpDriver = driver;
      const session = await driver.query('SELECT CLIENT, DRIVER, OS_NAME FROM EXA_DBA_SESSIONS WHERE SESSION_ID = CURRENT_SESSION');
      expect(session.getRows()).toEqual([{
        CLIENT: 'Javascript client 1',
        DRIVER: expect.stringMatching(runtime.driver.expectedName),
        OS_NAME: expect.stringMatching(runtime.driver.expectedDefaultOsName),
      }]);
    });

    describe('query()', () => {
      // [itest->dsn~runtime-query-execution~4]
      test('Exec and fetch', async () => {
        const driver = await openConnection();
        await createSimpleTestTable(driver);
        const data = await driver.query(`SELECT x FROM ${schemaName}.TEST_TABLE`);
        expect(data.getColumns()[0].name).toBe('X');
        expect(data.getRows()[0]['X']).toBe(15);
      });

      test('Fetch', async () => {
        const driver = await openConnection();
        await driver.execute(`CREATE SCHEMA ${schemaName}`);
        await driver.execute(`CREATE TABLE ${schemaName}.TEST_TABLE(x INT)`);
        const values = Array.from({ length: 10_000 }, (_, index) => `(${index})`);
        await driver.execute(`INSERT INTO ${schemaName}.TEST_TABLE VALUES ${values.join(',')}`);
        const data = await driver.query(`SELECT x FROM ${schemaName}.TEST_TABLE GROUP BY x ORDER BY x`);
        expect(data.getRows()).toHaveLength(10_000);
      });

      // Exasol returns small results in the first message and larger ones only via fetch: the limit applies to both.
      // [itest->dsn~runtime-query-execution~4]
      for (const resultSize of [20, 200, 1000]) {
        test(`limits a result of ${resultSize} rows to resultSetMaxRows`, async () => {
          const driver = await openConnection(undefined, undefined, undefined, { resultSetMaxRows: 10 });
          const data = await driver.query(`SELECT * FROM VALUES BETWEEN 1 AND ${resultSize} AS t(X) ORDER BY X`);
          expect(data.getRows()).toHaveLength(10);
        });
      }

      test('does not limit the result when resultSetMaxRows is 0', async () => {
        const driver = await openConnection(undefined, undefined, undefined, { resultSetMaxRows: 0 });
        const data = await driver.query('SELECT * FROM VALUES BETWEEN 1 AND 2000 AS t(X) ORDER BY X');
        expect(data.getRows()).toHaveLength(2000);
      });

      test('reuses a pooled connection after fetching a multi-block result set', async () => {
        const driver = await openConnection();
        const pool = runtime.pool.create(factory, { ...connection, minimumPoolSize: 1, maximumPoolSize: 1 });
        try {
          await driver.execute(`CREATE SCHEMA ${schemaName}`);
          await driver.execute(`CREATE TABLE ${schemaName}.TEST_TABLE(x INT)`);
          const values = Array.from({ length: 2000 }, (_, index) => `(${index})`);
          await driver.execute(`INSERT INTO ${schemaName}.TEST_TABLE VALUES ${values.join(',')}`);
          const firstResult = await pool.query(`SELECT x FROM ${schemaName}.TEST_TABLE ORDER BY x`);
          const secondResult = await pool.query(`SELECT x FROM ${schemaName}.TEST_TABLE ORDER BY x`);
          expect(firstResult.getRows()).toHaveLength(2000);
          expect(secondResult.getRows()).toHaveLength(2000);
        } finally {
          await pool.drain();
          await pool.clear();
        }
      });

      test('Cancel long running query', async () => {
        // [itest->dsn~runtime-query-cancellation~1]
        const driver = await openConnection();
        const startedAt = Date.now();
        const queryPromise = driver.query('select "$SLEEP"(5)');
        await new Promise(resolve => setTimeout(resolve, 500));
        await driver.cancel();
        await expect(queryPromise).rejects.toThrow("E-EDJS-25: SQL error: code: 'R0003', message: 'Client requested execution abort.");
        expect(Date.now() - startedAt).toBeLessThan(3000);
      });
    });

    describe('execute()', () => {
      // [itest->dsn~runtime-command-execution~1]
      test('Exec and fetch (raw)', async () => {
        // [itest->dsn~runtime-raw-response-execution~1]
        const driver = await openConnection();
        await driver.execute(`CREATE SCHEMA ${schemaName}`, undefined, undefined, 'raw');
        await driver.execute(`CREATE TABLE ${schemaName}.TEST_TABLE(x INT)`);
        await driver.execute(`INSERT INTO ${schemaName}.TEST_TABLE VALUES (15)`);
        const data = await driver.execute(`SELECT x FROM ${schemaName}.TEST_TABLE`, undefined, undefined, 'raw');
        expect(data.status).toBe('ok');
        expect(data.responseData.numResults).toBe(1);
        expect(data.responseData.results[0].resultType).toBe('resultSet');
        expect(data.responseData.results[0].resultSet?.data![0][0]).toBe(15);
      });

      test('Cancel long running statement', async () => {
        // [itest->dsn~runtime-query-cancellation~1]
        const driver = await openConnection();
        const startedAt = Date.now();
        const executePromise = driver.execute('select "$SLEEP"(5)');
        await new Promise(resolve => setTimeout(resolve, 500));
        await driver.cancel();
        await expect(executePromise).rejects.toThrow("E-EDJS-25: SQL error: code: 'R0003', message: 'Client requested execution abort.");
        expect(Date.now() - startedAt).toBeLessThan(3000);
      });
    });

    describe('prepare()', () => {
      const select100kRows = 'SELECT X FROM (SELECT * FROM VALUES BETWEEN 1 AND 100000 AS t(X)) WHERE X > ? ORDER BY X';

      // [itest->dsn~runtime-prepared-statement-execution~2]
      test('Execute prepared statement and fetch all rows', async () => {
        const driver = await openConnection();
        const statement = await driver.prepare(select100kRows);
        try {
          const response = await statement.execute(0);
          const resultSet = response.responseData.results[0].resultSet;
          expect(resultSet?.numRows).toBe(100_000);
          expect(resultSet?.numRowsInMessage).toBe(100_000);
          expect(resultSet?.data?.[0]).toHaveLength(100_000);
          expect(resultSet?.data?.[0][99_999]).toBe(100_000);
        } finally {
          await statement.close();
        }
      });

      test('Execute prepared statement with resultSetMaxRows', async () => {
        const driver = await openConnection(undefined, undefined, undefined, { resultSetMaxRows: 1500 });
        const statement = await driver.prepare(select100kRows);
        try {
          const response = await statement.execute(0);
          const resultSet = response.responseData.results[0].resultSet;
          expect(resultSet?.numRowsInMessage).toBe(1500);
          expect(resultSet?.data?.[0]).toHaveLength(1500);
        } finally {
          await statement.close();
        }
      });

      // [itest->dsn~runtime-prepared-statement-creation~1]
      test('Execute prepared statements without parameters', async () => {
        const driver = await openConnection();
        await driver.execute(`CREATE SCHEMA ${schemaName}`);
        await driver.execute(`CREATE TABLE ${schemaName}.TEST_TABLE(x INT)`);

        const insert = await driver.prepare(`INSERT INTO ${schemaName}.TEST_TABLE VALUES 42`);
        try {
          const response = await insert.execute();
          expect(response.responseData.results[0].rowCount).toBe(1);
        } finally {
          await insert.close();
        }

        const select = await driver.prepare(`SELECT x FROM ${schemaName}.TEST_TABLE`);
        try {
          const response = await select.execute();
          expect(response.responseData.results[0].resultSet?.data).toEqual([[42]]);
        } finally {
          await select.close();
        }
      });

      // [itest->dsn~runtime-prepared-statement-creation~1]
      test('Rejects executing a statement with parameters without values', async () => {
        const driver = await openConnection();
        const statement = await driver.prepare('SELECT ? FROM DUAL');
        try {
          await expect(statement.execute()).rejects.toThrow(
            'E-EDJS-4: Invalid number of values for prepared statement. Pass the values row by row, one per parameter: ' +
              'the number of values must be a positive multiple of the number of parameters, or zero for a statement without parameters.',
          );
        } finally {
          await statement.close();
        }
      });

      // [itest->dsn~runtime-prepared-statement-creation~1]
      test('Rejects invalid SQL with the SQL error and remains usable', async () => {
        const driver = await openConnection();
        await expect(driver.prepare('SELEC 1')).rejects.toThrow("E-EDJS-25: SQL error: code: '42000', message: 'syntax error, unexpected");
        const result = await driver.query('SELECT 1 AS X');
        expect(result.getRows()).toEqual([{ X: 1 }]);
      });

      // Covers rows in the first message and fetched rows, see query().
      for (const resultSize of [20, 200, 1000]) {
        test(`limits a prepared statement result of ${resultSize} rows to resultSetMaxRows`, async () => {
          const driver = await openConnection(undefined, undefined, undefined, { resultSetMaxRows: 10 });
          const statement = await driver.prepare('SELECT X FROM (SELECT * FROM VALUES BETWEEN 1 AND 1000 AS t(X)) WHERE X <= ? ORDER BY X');
          try {
            const response = await statement.execute(resultSize);
            const resultSet = response.responseData.results[0].resultSet;
            expect(resultSet?.numRowsInMessage).toBe(10);
            expect(resultSet?.data?.[0]).toHaveLength(10);
          } finally {
            await statement.close();
          }
        });
      }
    });

    afterEach(async () => {
      if (!connection || !factory) {
        return;
      }
      await tmpDriver?.close().catch(error => console.warn('Could not close driver', error));
      tmpDriver = undefined;
      const cleanupDriver = runtime.driver.create(factory, connection, runtime.driver.createSilentLogger());
      try {
        await cleanupDriver.connect();
        await cleanupDriver.execute(`DROP SCHEMA IF EXISTS ${schemaName} CASCADE`);
      } catch (error) {
        console.warn('Could not cleanup schema', schemaName, error);
      } finally {
        await cleanupDriver.close().catch(() => undefined);
      }
    });

    async function openConnection(url?: string, host = connection.host, port = connection.port, extraConfig: Partial<IntegrationConnectionConfig> = {}) {
      const driver = runtime.driver.create(factory, { ...connection, host, port, url, ...extraConfig });
      await driver.connect();
      tmpDriver = driver;
      return driver;
    }

    async function createSimpleTestTable(driver: IntegrationDriver) {
      await driver.execute(`CREATE SCHEMA ${schemaName}`);
      await driver.execute(`CREATE TABLE ${schemaName}.TEST_TABLE(x INT)`);
      await driver.execute(`INSERT INTO ${schemaName}.TEST_TABLE VALUES (15)`);
    }
  });
};
