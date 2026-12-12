/**
 * Hardened client: validates every path parameter, key, header and base URL
 * before a request is built, so hostile input never reaches `fetch`.
 */
import { OrchidClient } from "./client";
import {
  SecurityError,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeKey,
  assertSafeKeys,
  assertSafePathParam,
  assertSafeStructure,
} from "./security";
import type { CallArgs, ClientOptions, QueryValue, RawResponse } from "./types";

const ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);

/** Validate an API root: HTTP(S) only, no embedded credentials, no control chars. */
export function assertSafeBaseUrl(baseUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new SecurityError("Invalid base URL");
  }
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new SecurityError(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new SecurityError("Credentials must not be embedded in the base URL");
  }
  if (/[\u0000-\u001f\u007f]/.test(baseUrl)) {
    throw new SecurityError("Control character in base URL");
  }
  return parsed;
}

/**
 * Hardened {@link OrchidClient}.
 *
 * Every path parameter, query/body key, header and base URL is validated
 * against traversal, SSRF, prototype-pollution and CRLF injection before a
 * request is ever built, so hostile input can never reach `fetch`.
 */
export class SafeOrchidClient extends OrchidClient {
  constructor(options: ClientOptions = {}) {
    super(options);
    assertSafeBaseUrl(this.baseUrl);
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      assertSafeHeaderName(name);
      assertSafeHeaderValue(name, value);
    }
    if (options.privateToken !== undefined) {
      assertSafeHeaderValue("PRIVATE-TOKEN", options.privateToken);
    }
    if (options.tokenQueryParam !== undefined) {
      assertSafeKey(options.tokenQueryParam);
    }
  }

  private assertSafeArgs(args: CallArgs): void {
    if (args.path) {
      for (const [name, value] of Object.entries(args.path)) {
        assertSafeKey(name);
        assertSafePathParam(name, String(value));
      }
    }
    if (args.query) {
      assertSafeKeys(args.query);
      assertSafeStructure(args.query);
    }
    if (args.body) {
      assertSafeKeys(args.body);
      assertSafeStructure(args.body);
    }
    for (const [name, value] of Object.entries(args.options?.headers ?? {})) {
      assertSafeHeaderName(name);
      assertSafeHeaderValue(name, value);
    }
  }

  override buildUrl(
    pathTemplate: string,
    pathParams?: Record<string, string | number | boolean>,
    query?: Record<string, QueryValue | readonly QueryValue[]>
  ): URL {
    if (pathParams) {
      for (const [name, value] of Object.entries(pathParams)) {
        assertSafeKey(name);
        assertSafePathParam(name, String(value));
      }
    }
    if (query) {
      assertSafeKeys(query);
    }
    const url = super.buildUrl(pathTemplate, pathParams, query);
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  override async call<T = unknown>(operationId: string, args: CallArgs = {}): Promise<T> {
    this.assertSafeArgs(args);
    return super.call<T>(operationId, args);
  }

  override async requestRaw(operationId: string, args: CallArgs = {}): Promise<RawResponse> {
    this.assertSafeArgs(args);
    return super.requestRaw(operationId, args);
  }
}

/** Convenience factory mirroring `new SafeOrchidClient(options)`. */
export function createSafeClient(options: ClientOptions = {}): SafeOrchidClient {
  return new SafeOrchidClient(options);
}
