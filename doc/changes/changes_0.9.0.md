# Exasol Driver ts 0.9.0, released 2026-??-??

Code name: Connection Strings with Failover and Certificate Fingerprints

## Summary

This release adds support for Exasol connection strings in the `host` property, using the same syntax as the other Exasol drivers. A connection string can list several cluster nodes as host ranges (`10.0.0.10..12`, `exasol1..3`), comma-separated hosts and IPv6 addresses in brackets, and can contain a port that takes precedence over the `port` property. Node.js local file import and export open their tunnel to the node the driver is connected to. The driver and the connection pool try the hosts in random order and fail over to the next host when the WebSocket to a host cannot be opened.

The new `connectTimeout` property limits how long the driver waits for the WebSocket to a single host to open, and separately how long it waits for the login. It defaults to 20 seconds; `0` disables it. If opening the WebSocket times out, the driver tries the next host; if the login times out, `connect()` rejects with `E-EDJS-44`. Previously there was no timeout, so connections that take longer than 20 seconds to open the WebSocket or to log in now fail unless you increase `connectTimeout`. This also applies when the WebSocket URL is set explicitly with the `url` property.

When no host can be reached, `connect()` now rejects with error `E-EDJS-42`, which lists every host with its cause, instead of the socket error of the single host. If no WebSocket can be opened, the driver is no longer closed permanently, so `connect()` can be called again. A WebSocket error after the WebSocket opened still closes the driver, as before. If the WebSocket closes or fails before it opens, the driver calls `onError` once for the connection attempt; it no longer calls `onClose` in this case, because no connection was open. `onError` remains reserved for WebSocket errors: it is not called for configuration errors such as an invalid connection string.

When the login fails, the driver now closes the WebSocket and discards the unauthenticated connection instead of leaving it open.

The driver now supports the same server certificate modes as the other Exasol drivers. A SHA-256 certificate fingerprint in the connection string (`host/fingerprint`) makes the driver accept only that certificate and skip the certificate authority and host name checks, for example for Exasol SaaS private endpoints with self-signed certificates. Fingerprints must have the 64 hexadecimal characters of a SHA-256 fingerprint; others are rejected with `E-EDJS-48` before connecting. The driver verifies the fingerprint before sending credentials or any Exasol command; if it does not match, `connect()` rejects with `E-EDJS-46` without trying other hosts. The new `validateServerCertificate` property (default `true`) and the fingerprint `nocertcheck` accept any certificate and log a warning to the configured logger; use them instead of `NODE_TLS_REJECT_UNAUTHORIZED=0`. These modes require Node.js and a WebSocket factory that returns `ws` WebSockets; the browser entry point rejects them with `E-EDJS-45`. In Node.js, if the default validation rejects an untrusted certificate, the error `E-EDJS-49` now names the host and suggests adding the fingerprint.

`ExasolPool` no longer retries forever when it cannot open a connection, for example because of wrong credentials, unreachable hosts or a fingerprint mismatch. The query now rejects with the connection error; the next query tries again.

The WebSocket factory now receives a second argument `{ rejectUnauthorized }`, which it should pass on to `ws`. Existing factories keep working for the default certificate validation.

`Statement.execute()` of prepared statements now fetches all rows of result sets and closes their result-set handles, like `query()` does. Previously it returned only the rows of the first message, which is none for large results. The driver now also closes result sets when fetching their rows fails, instead of leaving them open until the session ends. If Exasol rejects fetching rows with an SQL error, `query()`, `execute()`, `executeBatch()` and `Statement.execute()` now reject with that SQL error (`E-EDJS-25`) instead of a `TypeError`. When `Statement.execute()` fails, the prepared statement now keeps its connection until `close()` instead of returning it to the pool while the statement still uses it. Calling `close()` a second time no longer releases the connection again. **Close prepared statements also when `execute()` fails**, with `await using` or in a `finally` block; otherwise their connection stays claimed.

`resultSetMaxRows` now also limits the rows that Exasol returns directly in the execute response, which is where small results arrive. Previously such results were returned with all their rows. `resultSetMaxRows: 0` (and negative values) now mean no limit, as documented. Previously `0` returned only the rows of the execute response, which is none for large results. If Exasol answers a fetch with no rows before all rows have arrived, the driver now rejects with `E-EDJS-50` instead of sending the same fetch again forever.

`prepare()` now rejects with the SQL error (`E-EDJS-25`) when Exasol rejects the statement, instead of a `TypeError`, and statements without parameters can now be prepared and executed with no values. Previously both failed and left the connection claimed, so the driver rejected every later operation with `E-EDJS-8`. `prepare()` now releases the connection whenever it fails. `Statement.execute()` of a statement with parameters now rejects with `E-EDJS-4` when called without values; previously Exasol executed it zero times without an error. The message of `E-EDJS-4` now explains which numbers of values `Statement.execute()` accepts.

## Features

* #123: Added support for Exasol connection strings with host ranges, host lists and failover
* #41: Added server certificate fingerprint validation and the `validateServerCertificate` property

## Bugfixes

* #128: Fixed `ExasolPool` retrying forever when it cannot create a connection
* #134: Fixed `Statement.execute()` not fetching all rows of a result set and leaving its result-set handle open
* #135: Fixed `resultSetMaxRows` being ignored for rows in the execute response, and `0` not meaning no limit
* #131: Fixed `prepare()` failing with a `TypeError` for SQL errors and statements without parameters, and leaving the driver unusable

## Security

* Updated `node-forge` to 1.4.3 to fix multiple vulnerabilities (e.g. GHSA-86w9-cpqp-85rv, GHSA-6qrw-m8cv-hcxf, GHSA-5cwg-6vw7-rj6p)
* #126: Fixed security advisories in development dependencies

## Dependency Updates

### Compile Dependency Updates

* Updated `node-forge:^1.4.0` to `^1.4.3`

### Development Dependency Updates

* Updated `vite:^8.3.1` to `^8.4.0`
* Updated `vitest:^5.0.3` to `^5.1.2`
* Updated `@vitest/browser-playwright:^5.0.3` to `^5.1.2`
* Updated `@vitest/coverage-v8:^5.0.3` to `^5.1.2`
* Updated `typescript-eslint:^8.71.0` to `~8.72.2`
