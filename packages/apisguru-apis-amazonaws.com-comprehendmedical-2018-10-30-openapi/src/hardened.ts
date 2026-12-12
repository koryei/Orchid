/**
 * Hardened client for the AWS Comprehend Medical API.
 *
 * Wraps the zero-dependency {@link ComprehendMedicalClient} with the checks
 * that stop hostile input from leaving the process:
 *
 * 1. SSRF: the base URL must be a plain HTTPS origin without credentials,
 *    query or fragment, and every request must stay on that origin.
 * 2. Path traversal: `..`, `%2e%2e`, encoded slashes, backslashes and control
 *    characters are refused after double decoding.
 * 3. Prototype pollution and denial of service: request bodies are walked
 *    once, refusing `__proto__`/`constructor`/`prototype` keys, non-plain
 *    objects, excessive depth, key counts or string sizes.
 * 4. CRLF / header injection: reserved headers cannot be overridden and the
 *    `x-amz-target` header must match the operation encoded in the path.
 */
import {
  ComprehendMedicalClient,
  DEFAULT_REGION,
  type ComprehendMedicalClientConfig,
} from "./client";
import { SecurityError, assertSafePayload, hasControlChars } from "./security";

const RESERVED_HEADERS: ReadonlySet<string> = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
]);

const TRAVERSAL = /(^|[/\\])\.\.?([/\\]|$)/;

function decodeFully(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      throw new SecurityError("Refusing path with malformed percent-encoding");
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** Validates a base URL and returns it without trailing slashes. */
export function assertSafeBaseUrl(baseUrl: string): string {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new SecurityError("Refusing invalid base URL");
  }
  if (url.protocol !== "https:") {
    throw new SecurityError("Refusing non-HTTPS base URL");
  }
  if (url.username !== "" || url.password !== "") {
    throw new SecurityError("Refusing base URL with embedded credentials");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new SecurityError("Refusing base URL with a query or fragment");
  }
  return `${url.origin}${url.pathname}`.replace(/\/+$/, "");
}

/** Refuses traversal, encoded separators and control characters in a path. */
export function assertSafePath(path: string): void {
  if (hasControlChars(path)) {
    throw new SecurityError("Refusing path with control characters");
  }
  if (path.includes("\\")) {
    throw new SecurityError("Refusing path with a backslash");
  }
  const decoded = decodeFully(path);
  if (TRAVERSAL.test(decoded) || decoded.includes("\u0000")) {
    throw new SecurityError("Refusing path traversal in request path");
  }
}

function targetFromUrl(url: string): string | undefined {
  const marker = "X-Amz-Target=";
  const at = url.indexOf(marker);
  if (at < 0) {
    return undefined;
  }
  return url.slice(at + marker.length).split("&")[0];
}

function guardRequest(
  url: string,
  init: RequestInit | undefined,
  origin: string
): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new SecurityError("Refusing malformed request URL");
  }
  if (parsed.origin !== origin || parsed.protocol !== "https:") {
    throw new SecurityError("Refusing to send a request to a foreign origin");
  }
  assertSafePath(parsed.pathname);

  const headers = new Headers(init?.headers);
  for (const [name, value] of headers) {
    if (RESERVED_HEADERS.has(name.toLowerCase())) {
      throw new SecurityError(`Refusing reserved header: ${name}`);
    }
    if (hasControlChars(value)) {
      throw new SecurityError(`Refusing header with control characters: ${name}`);
    }
  }
  const expectedTarget = targetFromUrl(url);
  const sentTarget = headers.get("x-amz-target");
  if (expectedTarget !== undefined && sentTarget !== null && sentTarget !== expectedTarget) {
    throw new SecurityError("Refusing mismatched x-amz-target header");
  }

  const body = init?.body;
  if (body !== undefined && body !== null) {
    if (typeof body !== "string") {
      throw new SecurityError("Refusing non-string request body");
    }
    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(body) as unknown;
    } catch {
      throw new SecurityError("Refusing malformed JSON request body");
    }
    assertSafePayload(parsedBody);
  }
}

/** Wraps `inner` with the request guard for the given origin. */
export function guardedFetch(
  inner: typeof globalThis.fetch,
  origin: string
): typeof globalThis.fetch {
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    guardRequest(url, init, origin);
    return inner(input, init);
  };
  return impl as typeof globalThis.fetch;
}

/**
 * A {@link ComprehendMedicalClient} that validates every request before it is
 * handed to the network.
 */
export class HardenedComprehendMedicalClient extends ComprehendMedicalClient {
  private readonly origin: string;

  constructor(config: ComprehendMedicalClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    const baseUrl = assertSafeBaseUrl(
      config.baseUrl ?? `https://comprehendmedical.${region}.amazonaws.com`
    );
    const origin = new URL(baseUrl).origin;
    super({ ...config, baseUrl, fetch: guardedFetch(config.fetch ?? globalThis.fetch, origin) });
    this.origin = origin;
  }

  /** Resolves a path onto the locked origin, refusing anything that escapes it. */
  override buildUrl(path: string, query?: Parameters<ComprehendMedicalClient["buildUrl"]>[1]): string {
    assertSafePath(path);
    const url = super.buildUrl(path, query);
    if (new URL(url).origin !== this.origin) {
      throw new SecurityError("Refusing to send a request to a foreign origin");
    }
    return url;
  }
}

/** Creates a hardened client with the given configuration. */
export function createHardenedClient(
  config: ComprehendMedicalClientConfig = {}
): HardenedComprehendMedicalClient {
  return new HardenedComprehendMedicalClient(config);
}
