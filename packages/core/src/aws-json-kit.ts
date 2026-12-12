/**
 * Small helpers shared by generated AWS JSON SDKs: abort propagation,
 * pagination query extraction and AWS error-code decoding.
 *
 * Exports are prefixed so they never collide with the other modules of
 * `@factory/core`, and this module imports nothing that pulls in the barrel.
 */
import { GUARD_UNSAFE_KEYS, guardHeaderValue } from "./aws-json-guard";

/** Value accepted as one query-string parameter. */
export type AwsQueryValue = string | number | boolean | null | undefined;

/** Query-string parameter bag. */
export type AwsQueryParams = Record<string, AwsQueryValue>;

/** Wires `controller` to `external`, aborting at once if it is already aborted. */
export function awsLinkAbort(
  controller: AbortController,
  external: AbortSignal | undefined
): () => void {
  if (external === undefined) {
    return () => {};
  }
  if (external.aborted) {
    controller.abort();
    return () => {};
  }
  const forward = (): void => controller.abort();
  external.addEventListener("abort", forward, { once: true });
  return () => external.removeEventListener("abort", forward);
}

/** True when the caller has cancelled the request. */
export function awsIsCancelled(external: AbortSignal | undefined): boolean {
  return external !== undefined && external.aborted;
}

/**
 * Picks the declared query parameters out of an input object. Only strings and
 * finite numbers are forwarded, polluting names are ignored and CRLF is refused.
 */
export function awsPickQueryParams(
  input: Readonly<Record<string, unknown>>,
  names: readonly string[]
): AwsQueryParams | undefined {
  const query: Record<string, string | number> = {};
  for (const name of names) {
    if (GUARD_UNSAFE_KEYS.has(name)) {
      continue;
    }
    const value = input[name];
    if (typeof value === "string") {
      query[name] = guardHeaderValue(value);
    } else if (typeof value === "number" && Number.isFinite(value)) {
      query[name] = value;
    }
  }
  return Object.keys(query).length > 0 ? query : undefined;
}

/** Extracts the service error code from an AWS JSON error body. */
export function awsErrorCodeFrom(body: unknown, status: number): string {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record.__type ?? record.code ?? record.Code;
    if (typeof raw === "string" && raw.length > 0) {
      return raw.includes("#") ? raw.slice(raw.lastIndexOf("#") + 1) : raw;
    }
  }
  return `HTTP_${status}`;
}
