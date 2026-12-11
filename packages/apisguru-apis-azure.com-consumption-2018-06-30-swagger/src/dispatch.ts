/**
 * Argument dispatch for the table-driven client.
 *
 * `ROUTES` describes every operation with a numeric "call shape"; this module
 * turns the positional arguments of a typed method into a request init without
 * any per-endpoint code.
 */

import type { QueryValue, RequestOptions, ReservationSummariesQuery } from "./types";

/** Arguments of one dispatched call, after the path parameters. */
export interface CallInit {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** OData query options, mapped onto their `$`-prefixed wire names. */
const LIST_KEYS = ["apply", "expand", "filter", "skiptoken", "top"] as const;

/** Map any subset of OData query options onto their `$`-prefixed wire names. */
export function odata(source: Record<string, unknown> | undefined): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const key of LIST_KEYS) {
    query[`$${key}`] = source?.[key] as QueryValue;
  }
  return query;
}

function isOptions(value: unknown): value is RequestOptions {
  return typeof value === "object" && value !== null && "signal" in value;
}

/**
 * Turn the positional arguments of one table row into a {@link CallInit}.
 *
 * Shapes: `0` path params only, `1` OData list query, `2` JSON body,
 * `3` required `$filter`, `4` required `grain` plus optional `$filter`,
 * `5` delete (no extra arguments).
 */
export function callInit(shape: number, rest: readonly unknown[]): CallInit {
  const options = (index: number): RequestOptions | undefined => rest[index] as RequestOptions | undefined;
  if (shape === 1) {
    if (isOptions(rest[0])) {
      return { signal: rest[0].signal };
    }
    return { query: odata(rest[0] as Record<string, unknown> | undefined), signal: options(1)?.signal };
  }
  if (shape === 2) {
    return { body: rest[0], signal: options(1)?.signal };
  }
  if (shape === 3) {
    return { query: { "$filter": rest[0] as string }, signal: options(1)?.signal };
  }
  if (shape === 4) {
    const params = rest[1] as ReservationSummariesQuery | undefined;
    return { query: { grain: rest[0] as string, "$filter": params?.filter }, signal: options(2)?.signal };
  }
  return { signal: options(0)?.signal };
}
