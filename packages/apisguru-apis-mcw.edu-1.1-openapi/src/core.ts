/**
 * Core SDK types and URL construction for the RGD REST API.
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`), so
 * the same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */
import {
  assertSafeHeader,
  assertSameOrigin,
  assertSupportedProtocol,
  encodePathSegment,
  isUnsafeText,
  sanitizeRecord,
} from "./security.js";

/** Any JSON value returned by the RGD service. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** A single `(method, path)` pair described by the OpenAPI document. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Runtime description of one operation, used for validation and discovery. */
export interface OperationSpec extends EndpointSpec {
  /** Comma separated names of path parameters that must be integers. */
  readonly ints?: string;
  /** True when the operation accepts a JSON request body. */
  readonly body?: boolean;
}

/** Values supplied for the templated parameters of an operation. */
export type Params = { readonly [key: string]: string | number | boolean | undefined | null };

export interface RequestOptions {
  readonly params?: Params;
  readonly query?: Params;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

/** Error thrown for non-2xx responses and exhausted retries. */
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

export const DEFAULT_BASE_URL = "https://rest.rgd.mcw.edu/rgdws";
export const TEMPLATE_PARAM = /\{([^}]+)\}/g;

/** Names of the `{placeholder}` segments of a path template. */
export function pathParamNames(pathTemplate: string): string[] {
  return [...pathTemplate.matchAll(TEMPLATE_PARAM)].map((match) => match[1] as string);
}

/** Parses and validates a configured base URL against origin/credential injection. */
export function parseBase(baseUrl: string): URL {
  if (isUnsafeText(baseUrl) || baseUrl.includes("\\")) {
    throw new Error("Unsafe base URL rejected");
  }
  const base = assertSupportedProtocol(new URL(baseUrl));
  if (base.username !== "" || base.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return base;
}

/** Builds a request URL from a path template, path parameters and query values. */
export function buildUrl(baseUrl: string, pathTemplate: string, params?: Params, query?: Params): URL {
  const base = parseBase(baseUrl);
  const resolved = pathTemplate.replace(TEMPLATE_PARAM, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined || value === null) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(String(value));
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = assertSameOrigin(new URL(`${base.origin}${prefix}${suffix}`), base);
  if (query) {
    const safeQuery = sanitizeRecord(query);
    for (const [key, value] of Object.entries(safeQuery)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/** Validates and returns the caller supplied headers. */
export function safeHeaders(headers: { readonly [key: string]: string }): { [key: string]: string } {
  const out: { [key: string]: string } = {};
  for (const [key, value] of Object.entries(sanitizeRecord(headers))) {
    out[key] = assertSafeHeader(key, value);
  }
  return out;
}
