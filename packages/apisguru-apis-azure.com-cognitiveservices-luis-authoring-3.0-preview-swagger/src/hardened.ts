import { OrchidClient, type CallOptions, type ClientOptions, type PathParams, type QueryValue } from "./client";
import {
  assertSafeBaseUrl,
  assertSafeBody,
  assertSafeKey,
  assertSafePathParam,
  assertSafeQuery,
  redactError,
  redactSecret,
} from "./security";

const METHOD_PATTERN = /^[A-Z]+$/;
const UNSAFE_PATH_PATTERN = /[\u0000-\u001f\u007f\\]|(^|\/)\.\.(\/|$)|%2e|%2f|%5c|%00/i;

/** Reject methods and paths that could break out of the request line. */
function assertSafeRequestTarget(method: string, path: string): void {
  if (!METHOD_PATTERN.test(method)) {
    throw new Error("Invalid HTTP method");
  }
  if (path.length === 0 || path.length > 2_048 || UNSAFE_PATH_PATTERN.test(path)) {
    throw new Error("Invalid request path");
  }
}

/**
 * `OrchidClient` with every hostile input class validated before a request
 * leaves the process: origin override, path traversal, prototype pollution,
 * CRLF header injection, oversized bodies and secret leakage in errors.
 */
export class HardenedClient extends OrchidClient {
  private readonly secret: string | undefined;

  constructor(options: ClientOptions = {}) {
    super(options);
    if (options.baseUrl !== undefined) {
      assertSafeBaseUrl(options.baseUrl);
    }
    this.secret = options.apiKey;
  }

  /** Remove the subscription key from any text before it is surfaced. */
  redact(text: string): string {
    return redactSecret(text, this.secret);
  }

  override buildUrl(
    path: string,
    pathParams: PathParams = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (UNSAFE_PATH_PATTERN.test(path)) {
      throw new Error("Invalid request path");
    }
    const safeParams: Record<string, string> = {};
    for (const [key, value] of Object.entries(pathParams)) {
      assertSafeKey(key, "path");
      const text = String(value);
      assertSafePathParam(key, text);
      safeParams[key] = text;
    }
    const safeQuery: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) {
        continue;
      }
      assertSafeQuery(key, String(value));
      safeQuery[key] = value;
    }
    return super.buildUrl(path, safeParams, safeQuery);
  }

  override async request<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    assertSafeRequestTarget(method.toUpperCase(), path);
    if (options.body !== undefined) {
      assertSafeBody(options.body);
    }
    try {
      return await super.request<T>(method, path, options);
    } catch (error) {
      throw redactError(error, this.secret);
    }
  }
}

/** Convenience factory mirroring `new HardenedClient(options)`. */
export function createHardenedClient(options: ClientOptions = {}): HardenedClient {
  return new HardenedClient(options);
}
