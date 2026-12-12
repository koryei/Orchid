/**
 * Table-driven operation dispatch: turns an endpoint row plus a flat input bag
 * into the path, query and body of one SDK call, and installs the camelCase
 * method of every row on a client instance.
 */
import { BY_ID, ROWS } from "./endpoints";
import { methodName } from "./naming";
import type { QueryValue, RequestOptions } from "./types";

/** One installed operation method. */
export type Operation = (
  input?: Record<string, unknown>,
  arg2?: unknown,
  arg3?: unknown
) => Promise<unknown>;

/** Minimal client surface the dispatcher needs. */
export interface Dispatcher {
  call<T = unknown>(
    operationId: string,
    args: {
      path?: Readonly<Record<string, string>>;
      query?: Readonly<Record<string, QueryValue>>;
      body?: unknown;
    },
    options?: RequestOptions
  ): Promise<T>;
}

const BODY_METHODS: ReadonlySet<string> = new Set<string>(["PUT", "PATCH", "POST"]);

function textOf(value: unknown): string | undefined {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return undefined;
}

/** Runs one operation row with a flat input bag, an optional body and options. */
export function operationOf(
  client: Dispatcher,
  operationId: string,
  input: Record<string, unknown> = {},
  arg2?: unknown,
  arg3?: unknown
): Promise<unknown> {
  const row = BY_ID.get(operationId);
  if (row === undefined) {
    return Promise.reject(new Error(`Unknown operationId: ${operationId}`));
  }
  const [method, template] = row;
  const withBody = BODY_METHODS.has(method);
  const body = withBody ? arg2 : undefined;
  const options = (withBody ? arg3 : arg2) as RequestOptions | undefined;
  const path: Record<string, string> = {};
  for (const match of template.matchAll(/\{(\w+)\}/g)) {
    const name = match[1] ?? "";
    const value = textOf(input[name]);
    if (value !== undefined) {
      path[name] = value;
    }
  }
  const query: Record<string, QueryValue> = {
    $top: textOf(input.top),
    $filter: textOf(input.filter),
  };
  return client.call(operationId, { path, query, body }, options ?? {});
}

/** Installs one camelCase method per endpoint row on `target`. */
export function installOperations(
  target: object,
  dispatch: (operationId: string, input: Record<string, unknown>, arg2?: unknown, arg3?: unknown) => Promise<unknown>
): void {
  const record = target as Record<string, Operation>;
  for (const row of ROWS) {
    const operationId = row[2];
    record[methodName(operationId)] = async (input, arg2, arg3) =>
      dispatch(operationId, input ?? {}, arg2, arg3);
  }
}
