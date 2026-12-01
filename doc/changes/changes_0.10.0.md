# Exasol Driver ts 0.10.0, released 2026-??-??

Code name: Replace node-forge

## Summary

This release replaces `node-forge` with `node-rsa` (login password encryption) and `selfsigned`
(ad-hoc TLS certificates for local file import/export). Certificate generation is now asynchronous
and abort-aware. The Node.js entry point now requires Node.js 20.19 or later.


## Features

* #113: Replace node-forge with node-rsa and selfsigned

## Dependency Updates

### Compile Dependency Updates

* Added `selfsigned:^5.5.0`
* Added `node-rsa:^2.0.0`
* Removed `node-forge:^1.4.3`

### Development Dependency Updates

* Removed `@types/node-forge:^1.3.14`
