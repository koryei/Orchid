/** Installs one SDK method per endpoint-table row and splits positional arguments. */
import { encodeSegment } from "./security.js";
import type { FaceOperation } from "./table.js";
import type { QueryInit, RequestInitOptions } from "./types.js";

/** Executes one table row with the positional arguments supplied by a caller. */
export interface OperationRunner {
  (operation: FaceOperation, args: readonly unknown[]): Promise<unknown>;
}

/** Path parameter values in template order. */
export type PathValues = Record<string, string | number>;

function isSignal(value: unknown): value is AbortSignal {
  if (value === null || typeof value !== "object") return false;
  const candidate = value as { aborted?: unknown; addEventListener?: unknown };
  return typeof candidate.aborted === "boolean" && typeof candidate.addEventListener === "function";
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
}

/** Number of positional arguments a row accepts before its options bag. */
export function positionalCount(operation: FaceOperation): number {
  const hasInput = operation.query.length > 0 || operation.body !== "none";
  return operation.pathParams.length + (hasInput ? 1 : 0);
}

/**
 * Splits the trailing options bag (a bare `AbortSignal`, `{ signal }` or `{}`)
 * off a positional argument list. Arguments beyond the row's positional count
 * are the only candidates, so an empty query or body object is never mistaken
 * for options.
 */
export function splitOptions(
  args: readonly unknown[],
  expected: number
): readonly [readonly unknown[], RequestInitOptions] {
  if (args.length <= expected) return [args, {}];
  const last = args[args.length - 1];
  const positional = args.slice(0, expected);
  if (isSignal(last)) return [positional, { signal: last }];
  if (isPlainObject(last)) {
    const keys = Object.keys(last);
    if (keys.length === 0) return [positional, {}];
    if (keys.length === 1 && keys[0] === "signal") return [positional, last as RequestInitOptions];
  }
  return [args, {}];
}

function asQuery(value: unknown): QueryInit | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return undefined;
  return value as QueryInit;
}

function withoutBody(input: Record<string, unknown>): QueryInit {
  const query: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (key !== "body") query[key] = value;
  }
  return query as QueryInit;
}

/**
 * Splits positional arguments into path values, query values and a body.
 * When a row has both query fields and a body, the caller passes one object
 * holding the body under `body` plus the query fields.
 */
export function splitArgs(
  operation: FaceOperation,
  positional: readonly unknown[]
): readonly [PathValues, QueryInit | undefined, unknown] {
  const pathParams: PathValues = {};
  operation.pathParams.forEach((name, index) => {
    const value = positional[index];
    if (typeof value === "string" || typeof value === "number") pathParams[name] = value;
  });
  const candidate = positional[operation.pathParams.length];
  if (operation.query.length > 0 && operation.body === "none") {
    return [pathParams, asQuery(candidate), undefined];
  }
  if (operation.query.length > 0) {
    const input = candidate === null || typeof candidate !== "object" ? {} : (candidate as Record<string, unknown>);
    return [pathParams, withoutBody(input), input["body"]];
  }
  if (operation.body !== "none") {
    return [pathParams, undefined, candidate];
  }
  return [pathParams, undefined, undefined];
}

/** Substitutes encoded path parameters into a path template. */
export function buildPath(template: string, params: PathValues): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeSegment(String(value));
  });
}

/** Defines one non-enumerable method per row on `target`. */
export function installMethods(target: object, operations: readonly FaceOperation[], runner: OperationRunner): void {
  const record = target as Record<string, unknown>;
  for (const operation of operations) {
    Object.defineProperty(record, operation.sdkMethod, {
      value: (...args: unknown[]): Promise<unknown> => runner(operation, args),
      writable: true,
      configurable: true,
      enumerable: false,
    });
  }
}
