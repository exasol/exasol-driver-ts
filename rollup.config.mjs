import json from '@rollup/plugin-json';
import typescript from '@rollup/plugin-typescript';
import commonjs from '@rollup/plugin-commonjs';
import { nodeResolve } from '@rollup/plugin-node-resolve';

import { readFileSync } from 'node:fs';
const pkg = JSON.parse(readFileSync('package.json', { encoding: 'utf8' }));

// [impl->dsn~decision-publish-cjs-and-esm~3]
export default [
  {
    input: 'src/index.ts',
    output: [
      {
        file: pkg.main,
        format: 'cjs',
      },
      {
        file: pkg.module,
        format: 'esm',
      },
    ],
    external: [
      ...Object.keys(pkg.dependencies || {}),
      ...Object.keys(pkg.peerDependencies || {}),
      'node:crypto', 'node:fs', 'node:net', 'node:tls', 'node:path', 'node:stream',
    ],
    plugins: [json(), typescript()],
  },
  {
    input: 'src/browser.ts',
    output: [
      {
        file: 'dist/browser.cjs',
        format: 'cjs',
      },
      {
        file: 'dist/browser.esm.js',
        format: 'esm',
      },
    ],
    external: [
      // Bundle generic-pool with a browser-compatible events implementation.
      ...Object.keys(pkg.dependencies || {}).filter((dependency) => dependency !== 'generic-pool'),
      ...Object.keys(pkg.peerDependencies || {}),
    ],
    plugins: [json(), nodeResolve({ browser: true, preferBuiltins: false }), commonjs(), typescript()],
  },
];
