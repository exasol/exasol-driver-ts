# Exasol Driver ts 0.10.0, released 2026-??-??

Code name: Replace node-forge

## Summary

This release replaces `node-forge` with `node-rsa` (login password encryption) and `selfsigned`
(ad-hoc TLS certificates for local file import/export). Certificate generation is now asynchronous
and abort-aware.

## Breaking Changes

* The Node.js entry point now requires Node.js 22 or later.
* This release no longer supports Exasol version 8.29.x.

## Features

* #113: Replace node-forge with node-rsa and selfsigned

## Dependency Updates

### Compile Dependency Updates

* Updated `pako:^3.0.2` to `^3.0.3`
* Added `selfsigned:^5.5.0`
* Added `node-rsa:^2.1.0`
* Removed `node-forge:^1.4.3`

### Development Dependency Updates

* Updated `@typescript/native:npm:typescript@^7.0.2` to `npm:typescript@^7.1.2`
* Updated `eslint-config-prettier:^10.1.8` to `^10.2.0`
* Updated `globals:^17.13.0` to `^17.15.0`
* Updated `rollup:^4.63.5` to `^5.1.0`
* Updated `eslint:^10.11.0` to `^10.17.0`
* Updated `vite:^8.4.0` to `^8.4.4`
* Updated `@babel/preset-typescript:^8.0.1` to `^8.1.8`
* Updated `ts-jest:^29.4.14` to `^29.4.15`
* Updated `eslint-plugin-jest:^29.16.6` to `^29.18.2`
* Updated `@rollup/plugin-json:^6.1.0` to `^6.2.0`
* Updated `ws:^8.22.0` to `^8.23.4`
* Updated `testcontainers:^12.2.0` to `^12.2.3`
* Updated `@babel/preset-env:^8.0.6` to `^8.1.5`
* Updated `@rollup/plugin-typescript:^12.3.0` to `^12.4.0`
* Updated `prettier:^3.9.9` to `^3.10.3`
* Updated `hyparquet-writer:^0.16.10` to `^0.18.10`
* Updated `@babel/core:^8.0.6` to `^8.1.9`
* Updated `@types/node:^26.6.3` to `^26.6.12`
* Updated `audit-ci:^7.1.0` to `^7.1.2`
* Updated `typescript-eslint:~8.72.2` to `~8.76.0`
* Updated `tslib:^2.8.1` to `^2.9.1`
* Removed `@types/node-forge:^1.3.14`
