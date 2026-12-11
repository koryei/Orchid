/**
 * Shared request plumbing for the Azure Network Watcher SDK: parameter
 * encoding, retry/backoff, timeout and abort handling.
 */

import type { QueryValue, RequestOptions } from "./client";
import { safeSegment } from "./security";

/** Signature of the request primitive the generated operations call. */
export type RequestFn = (
  method: string,
  path: string,
  query: Record<string, QueryValue>,
  body: unknown,
  options: RequestOptions
) => Promise<unknown>;

/** `{subscriptionId}/{networkWatcherName}` becomes `["subscriptionId", "networkWatcherName"]`. */
export function pathParams(path: string): string[] {
  const names: string[] = [];
  const matcher = /\{([^}]+)\}/g;
  let match = matcher.exec(path);
  while (match !== null) {
    names.push(match[1] ?? "");
    match = matcher.exec(path);
  }
  return names;
}

/** Async wrapper so validation failures reject instead of throwing synchronously. */
export async function callWithPathParams(
  request: RequestFn,
  method: string,
  path: string,
  params: Record<string, string>,
  options: RequestOptions
): Promise<unknown> {
  let resolved = path;
  for (const name of pathParams(path)) {
    resolved = resolved.replace(`{${name}}`, safeSegment(params[name] ?? "", name));
  }
  return request(method, resolved, { "api-version": params.apiVersion }, params.body, options);
}
