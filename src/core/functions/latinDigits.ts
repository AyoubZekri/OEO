/**
 * Every date, time and number in the app written with Western digits (0123456789), whatever its locale ('ar-DZ',
 * 'ar-SA'…) or the phone's language: the formats are given the «latn» numbering system unless one is asked for.
 * Loaded once, first thing (main.tsx).
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- wraps the built-in constructors and prototype methods */

const latn = <T extends object | undefined>(options: T): T =>
  ({ ...(options || {}), numberingSystem: (options as any)?.numberingSystem || 'latn' }) as T;

const wrapFormat = (name: 'DateTimeFormat' | 'NumberFormat' | 'RelativeTimeFormat') => {
  const Original = (Intl as any)[name];
  if (!Original || Original.__latn) return;
  function Wrapped(this: unknown, locales?: any, options?: any) {
    return new Original(locales, latn(options));
  }
  Wrapped.prototype = Original.prototype;
  Object.setPrototypeOf(Wrapped, Original);
  (Wrapped as any).__latn = true;
  (Intl as any)[name] = Wrapped;
};

const wrapMethod = (proto: any, method: string) => {
  const original = proto[method];
  if (!original || original.__latn) return;
  const wrapped = function (this: unknown, locales?: any, options?: any) {
    return original.call(this, locales, latn(options));
  };
  (wrapped as any).__latn = true;
  proto[method] = wrapped;
};

wrapFormat('DateTimeFormat');
wrapFormat('NumberFormat');
wrapFormat('RelativeTimeFormat');
wrapMethod(Date.prototype, 'toLocaleDateString');
wrapMethod(Date.prototype, 'toLocaleTimeString');
wrapMethod(Date.prototype, 'toLocaleString');
wrapMethod(Number.prototype, 'toLocaleString');
wrapMethod(BigInt.prototype, 'toLocaleString');

export {};
