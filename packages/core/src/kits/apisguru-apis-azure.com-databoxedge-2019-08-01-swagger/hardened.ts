/**
 * Hardened transport layer for the Data Box Edge SDK.
 *
 * `HardenedClient` extends {@link OrchidClient} and closes the hostile-input
 * vectors a caller can reach from outside the SDK:
 *
 * 1. SSRF / origin override: credential-bearing base URLs and protocol-relative
 *    request paths are refused before a URL is ever built.
 * 2. Path traversal: dot segments are rejected and every path parameter is
 *    read as an own property and URI encoded.
 * 3. Prototype pollution: request bodies are walked and `__proto__`,
 *    `constructor` and `prototype` keys are refused.
 * 4. CRLF / header injection: header names must be RFC 7230 tokens, values may
 *    not contain CRLF or control characters, and Host/Content-Length style
 *    headers cannot be overridden by a caller.
 * 5. Oversized / deeply nested payloads: bounded before serialisation.
 * 6. Token leakage: every error message and stack is scrubbed of the bearer
 *    token before it escapes the client.
 *
 * Every guard fails closed with a plain `Error` that never carries a credential.
 */
import { OrchidClient } from "./client";
import type { ClientOptions, PathParams, QueryValue } from "./params";
import {
  MAX_STRING_LENGTH,
  assertSafeStructure,
  ownParam,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./security";

const PATH_KEYS = [
  "subscriptionId",
  "resourceGroupName",
  "deviceName",
  "name",
  "storageAccountName",
  "containerName",
] as const;

const RESTRICTED_HEADERS: ReadonlySet<string> = new Set([
  "connection",
  "content-length",
  "host",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

const FORBIDDEN_HEADERS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

function validateBaseUrl(baseUrl: string | undefined): string | undefined {
  if (baseUrl === undefined) {
    return undefined;
  }
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  return baseUrl;
}

function sanitizeHeaders(
  headers: Record<string, string> | undefined
): Record<string, string> | undefined {
  if (headers === undefined) {
    return undefined;
  }
  const out: Record<string, string> = {};
  for (const [rawName, rawValue] of Object.entries(headers)) {
    const name = sanitizeHeaderName(rawName);
    const lower = name.toLowerCase();
    if (FORBIDDEN_HEADERS.has(lower)) {
      throw new Error(`Forbidden header name: ${name}`);
    }
    if (RESTRICTED_HEADERS.has(lower)) {
      throw new Error(`Restricted header name: ${name}`);
    }
    out[name] = sanitizeHeaderValue(rawValue);
  }
  return out;
}

function scrubError(error: unknown, secrets: readonly string[]): unknown {
  if (error instanceof Error) {
    const message = redactSecrets(error.message, secrets);
    if (message !== error.message) {
      error.message = message;
    }
    if (typeof error.stack === "string") {
      const stack = redactSecrets(error.stack, secrets);
      if (stack !== error.stack) {
        error.stack = stack;
      }
    }
  }
  return error;
}

/** SDK client that refuses hostile input instead of forwarding it. */
export class HardenedClient extends OrchidClient {
  private readonly token: string | undefined;

  constructor(options: ClientOptions = {}) {
    const bearerToken = options.bearerToken;
    if (bearerToken !== undefined) {
      sanitizeHeaderValue(bearerToken);
    }
    super({
      ...options,
      baseUrl: validateBaseUrl(options.baseUrl),
      headers: sanitizeHeaders(options.headers),
    });
    this.token = bearerToken;
  }

  private get secrets(): readonly string[] {
    return this.token === undefined ? [] : [this.token];
  }

  /** Reject protocol-relative paths and credentials smuggled through a URL. */
  override buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    if (typeof path !== "string" || path.length === 0) {
      throw new Error("Invalid request path");
    }
    if (path.startsWith("//") || path.includes("\\")) {
      throw new Error("Protocol-relative path rejected (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      const raw: unknown = value;
      if (typeof raw === "string" && raw.length > MAX_STRING_LENGTH) {
        throw new Error(`Query parameter too long: ${key}`);
      }
      if (raw !== null && raw !== undefined && typeof raw === "object") {
        throw new Error(`Invalid query parameter type: ${key}`);
      }
    }
    const url = super.buildUrl(path, query);
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not embed credentials");
    }
    return url;
  }

  /** Read path parameters as own properties and refuse dot segments. */
  override resolvePath(template: string, params: PathParams): string {
    if (params === null || typeof params !== "object") {
      throw new Error("Invalid request parameters");
    }
    const cleaned: PathParams = {};
    for (const key of PATH_KEYS) {
      const value = ownParam(params, key);
      if (value === undefined) {
        continue;
      }
      if (value === "." || value === "..") {
        throw new Error(`Invalid path parameter: ${key}`);
      }
      if (/[\r\n\u0000]/.test(value)) {
        throw new Error(`Invalid path parameter: ${key}`);
      }
      cleaned[key] = value;
    }
    return super.resolvePath(template, cleaned);
  }

  /** Bound the payload, then run the request and scrub credentials from errors. */
  override async send(
    method: string,
    pathTemplate: string,
    params: PathParams = {}
  ): Promise<unknown> {
    if (params === null || typeof params !== "object") {
      throw new Error("Invalid request parameters");
    }
    if (params.body !== undefined) {
      assertSafeStructure(params.body);
    }
    try {
      return await super.send(method, pathTemplate, params);
    } catch (error) {
      throw scrubError(error, this.secrets);
    }
  }
}

/** Convenience factory mirroring `new HardenedClient(options)`. */
export function createHardenedClient(options: ClientOptions = {}): HardenedClient {
  return new HardenedClient(options);
}
