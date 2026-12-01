import { TextDecoder, TextEncoder } from 'node:util';

// Provide the explicit resource-management symbol when the runtime lacks it.
// TypeScript's `await using` helper requires this symbol at runtime.
if (Symbol.asyncDispose === undefined) {
  Object.defineProperty(Symbol, 'asyncDispose', {
    value: Symbol('Symbol.asyncDispose'),
  });
}
// jsdom does not expose these browser globals, which node-rsa uses for byte encoding.
if (globalThis.TextEncoder === undefined) {
  Object.defineProperty(globalThis, 'TextEncoder', { value: TextEncoder });
}
if (globalThis.TextDecoder === undefined) {
  Object.defineProperty(globalThis, 'TextDecoder', { value: TextDecoder });
}
