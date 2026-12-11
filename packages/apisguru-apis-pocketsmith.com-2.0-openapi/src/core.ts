/**
 * Runtime helpers shared by the SDK: errors, URL building, retry policy and the
 * endpoint manifest.
 */
import { ENDPOINT_TABLE } from "./endpoints/index.js";
import type { EndpointSpec, PathParams, QueryParams } from "./types.js";

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export const BASE_URL = "https://api.pocketsmith.com/v2";
export const RETRYABLE: readonly number[] = [429, 502, 503, 504];
export const UNSAFE = /[\r\n\0]/;
export const MAX_RETRY_AFTER_MS = 2_000;

/** Parses a response body, falling back to the raw text when it is not JSON. */
export function parseBody(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Builds a request URL from a base URL, a path template, path params and a query. */
export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: PathParams, query?: QueryParams): URL {
  const base = new URL(baseUrl);
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    const text = String(value);
    if (!text || text.includes("..") || /[/\\]/.test(text) || UNSAFE.test(text)) {
      throw new Error(`Unsafe path parameter: ${text}`);
    }
    return encodeURIComponent(text).replace(/%2C/gi, ",");
  });
  const url = new URL(
    `${base.origin}${base.pathname.replace(/\/+$/, "")}${resolved.startsWith("/") ? resolved : `/${resolved}`}`
  );
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  return url;
}

/** Every OpenAPI operation implemented by this SDK, built from the endpoint table. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Parses a `Retry-After` header (seconds or HTTP date) into a bounded delay. */
export function parseRetryAfter(value: string | null): number {
  if (!value) return 0;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  const date = Date.parse(value);
  if (Number.isFinite(date)) return Math.min(Math.max(date - Date.now(), 0), MAX_RETRY_AFTER_MS);
  return 0;
}
