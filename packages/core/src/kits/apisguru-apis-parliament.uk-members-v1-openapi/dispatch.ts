/**
 * Argument unpacking shared by the generated operation methods.
 */
import type { RequestOptions } from "./params";

/** What one generated method call resolves to. */
export interface UnpackedCall {
  readonly packed: boolean;
  readonly pathValues: Record<string, unknown>;
  readonly params: Record<string, unknown>;
  readonly options: RequestOptions;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !(value instanceof Date);
}

/**
 * Split the arguments of a generated method into path values, query
 * parameters and per-call options.
 *
 * When the first argument is a plain object it carries the `{placeholder}`
 * values by name and the query parameters together. Otherwise the leading
 * arguments fill the placeholders in order and the remaining ones are a
 * parameters object and/or a request-options object (`signal`).
 */
export function unpackCall(names: readonly string[], args: readonly unknown[]): UnpackedCall {
  const first = args[0];
  const packed = isPlainObject(first) && !("signal" in first);
  const pathValues: Record<string, unknown> = {};
  names.forEach((name, index) => {
    pathValues[name] = packed ? first[name] : args[index];
  });
  let params: Record<string, unknown> = packed ? first : {};
  let options: RequestOptions = {};
  for (const arg of args.slice(packed ? 1 : names.length)) {
    if (!isPlainObject(arg)) {
      continue;
    }
    if ("signal" in arg) {
      options = arg as RequestOptions;
    } else {
      params = arg;
    }
  }
  const query: Record<string, unknown> = { ...params };
  for (const name of names) {
    delete query[name];
  }
  return { packed, pathValues, params: query, options };
}
