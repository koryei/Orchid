/**
 * Hardened facade over {@link GoDaddyDomainsClient}.
 *
 * The base client is defensive about path parameters and constructor headers;
 * this layer additionally validates the base URL, every path parameter, every
 * per-request header name/value, query key/value and JSON body, and scrubs
 * credentials out of any error that escapes the transport.
 */
import {
  GoDaddyDomainsClient,
  buildUrl,
  type ClientConfig,
  type HeaderMap,
  type HttpMethod,
  type PathParams,
  type QueryParams,
  type QueryScalar,
  type QueryValue,
  type RequestOptions,
} from "./client.js";
import {
  assertPathParam,
  assertSafeHeader,
  assertSafeText,
  assertSafeUrl,
  isForbiddenKey,
  redact,
  sanitize,
} from "./security.js";

const QUERY_KEY = /^[A-Za-z0-9_.-]+$/;
const MAX_QUERY_VALUE = 4_096;

function sanitizeHeaders(headers?: HeaderMap): HeaderMap | undefined {
  if (!headers) return undefined;
  const out: { [key: string]: string } = {};
  for (const [name, value] of Object.entries(headers)) {
    if (isForbiddenKey(name)) throw new Error("Forbidden header name");
    out[name] = assertSafeHeader(name, value);
  }
  return out;
}

function sanitizePathParams(pathParams?: PathParams): PathParams | undefined {
  if (!pathParams) return undefined;
  const out: { [key: string]: string } = {};
  for (const [key, value] of Object.entries(pathParams)) out[key] = assertPathParam(key, value);
  return out;
}

function scalar(value: QueryScalar): QueryScalar {
  if (typeof value !== "string") return value;
  assertSafeText("query value", value);
  if (value.length > MAX_QUERY_VALUE) throw new Error("Oversized query value");
  return value;
}

function sanitizeQueryValue(value: QueryValue): QueryValue {
  if (value === undefined || value === null) return value;
  if (Array.isArray(value)) return (value as readonly QueryScalar[]).map(scalar);
  return scalar(value as QueryScalar);
}

function sanitizeQuery(query?: QueryParams): QueryParams | undefined {
  if (!query) return undefined;
  const out: { [key: string]: QueryValue } = {};
  for (const [key, value] of Object.entries(query)) {
    if (!QUERY_KEY.test(key) || isForbiddenKey(key)) throw new Error("Unsafe query parameter name");
    out[key] = sanitizeQueryValue(value);
  }
  return out;
}

/** Build a request URL after validating the origin, path parameters and query. */
export function buildSecureUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: QueryParams
): URL {
  return buildUrl(assertSafeUrl(baseUrl).toString(), pathTemplate, sanitizePathParams(pathParams), sanitizeQuery(query));
}

function scrub(error: unknown): unknown {
  if (!(error instanceof Error)) return error;
  const safe = redact(error.message);
  if (safe === error.message) return error;
  const replacement = new Error(safe);
  replacement.name = error.name;
  return replacement;
}

export class SecureDomainsClient extends GoDaddyDomainsClient {
  constructor(config: ClientConfig = {}) {
    super({
      ...config,
      baseUrl: config.baseUrl === undefined ? undefined : assertSafeUrl(config.baseUrl).toString(),
      headers: sanitizeHeaders(config.headers),
    });
  }

  override async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<unknown> {
    const safeOptions: RequestOptions = {
      query: sanitizeQuery(options?.query),
      headers: sanitizeHeaders(options?.headers),
      body: options?.body === undefined ? undefined : sanitize(options.body),
      signal: options?.signal,
    };
    try {
      return await super.send(method, pathTemplate, sanitizePathParams(pathParams), safeOptions);
    } catch (error) {
      throw scrub(error);
    }
  }
}

export function createSecureClient(config: ClientConfig = {}): SecureDomainsClient {
  return new SecureDomainsClient(config);
}
