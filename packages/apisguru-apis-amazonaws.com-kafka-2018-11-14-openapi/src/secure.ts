/**
 * Hostile-input hardened transport for the MSK SDK.
 *
 * {@link SecureKafkaClient} is a drop-in {@link KafkaClient} that refuses the
 * attack classes of the red-team escalation before anything reaches the
 * network:
 *
 * - SSRF: the configured base URL must be a plain http(s) origin and every
 *   resolved URL must keep that origin.
 * - Path traversal: path parameters are decoded up to three times and refused
 *   when they resolve to `..`, `%2e%2e`, encoded slashes or backslashes.
 * - Prototype pollution: `__proto__`, `constructor` and `prototype` keys are
 *   refused in query parameters and bodies.
 * - CRLF / header injection: header names and values are validated.
 * - ReDoS / oversized payloads: body nesting, node count and string length are
 *   bounded, and every guard is linear (no backtracking).
 * - Token leakage: thrown errors and their bodies are redacted.
 */
import {
  DEFAULT_REGION,
  KafkaApiError,
  KafkaClient,
  type KafkaClientConfig,
  type OperationId,
  type PathParams,
  type QueryParams,
  type RequestOptions,
} from "./client";
import {
  MAX_JSON_DEPTH,
  MAX_STRING_LENGTH,
  REDACTED,
  UnsafeInputError,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafeOriginPath,
  assertSafePathValue,
  assertShallow,
  isForbiddenKey,
  redactSecrets,
} from "./hardening";

/** Maximum number of values walked in one request body. */
export const MAX_BODY_NODES = 2000;

/** Configuration of a {@link SecureKafkaClient}. */
export interface SecureClientConfig extends KafkaClientConfig {
  /** Maximum accepted body nesting depth. */
  readonly maxPayloadDepth?: number;
  /** Extra literals that must never appear in an error message. */
  readonly secrets?: readonly string[];
}

/** Refuses prototype-polluting keys anywhere in a value. */
function assertNoForbiddenKeys(value: unknown): void {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node === null || typeof node !== "object") {
      continue;
    }
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      if (isForbiddenKey(key)) {
        throw new UnsafeInputError(`Prototype-polluting key refused: ${key}`);
      }
      stack.push(child);
    }
  }
}

/** Redacts every string of a parsed response body. */
function redactValue(value: unknown, secrets: readonly string[]): unknown {
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, secrets));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      out[redactSecrets(key, secrets)] = redactValue(child, secrets);
    }
    return out;
  }
  return value;
}

/** Rebuilds an error with every credential removed from message and body. */
export function sanitizeError(error: unknown, secrets: readonly string[]): unknown {
  if (error instanceof KafkaApiError) {
    return new KafkaApiError(
      redactSecrets(error.message, secrets),
      error.status,
      redactValue(error.body, secrets),
      error.code === undefined ? undefined : redactSecrets(error.code, secrets)
    );
  }
  if (error instanceof Error) {
    const message = redactSecrets(error.message, secrets);
    if (message === error.message) {
      return error;
    }
    const copy = new Error(message);
    copy.name = error.name;
    return copy;
  }
  return error;
}

/** Refuses a query key or value that could smuggle a header or a prototype. */
function assertSafeQuery(query: QueryParams | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (isForbiddenKey(key)) {
      throw new UnsafeInputError(`Prototype-polluting query key refused: ${key}`);
    }
    assertSafeHeader("x-query-key", key);
    const items = Array.isArray(value) ? value : [value];
    for (const item of items) {
      if (item === undefined) {
        continue;
      }
      assertSafeHeader("x-query-value", String(item));
    }
  }
}

/** Refuses a body that is too deep, too large or carries a hostile key. */
function assertSafeBody(body: unknown, maxDepth: number): void {
  if (body === undefined) {
    return;
  }
  assertShallow(body, maxDepth);
  assertNoForbiddenKeys(body);
  const stack: unknown[] = [body];
  let nodes = 0;
  while (stack.length > 0) {
    const node = stack.pop();
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      throw new UnsafeInputError(`Payload exceeds ${MAX_BODY_NODES} values`);
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING_LENGTH) {
        throw new UnsafeInputError(`String value exceeds ${MAX_STRING_LENGTH} characters`);
      }
      continue;
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    for (const child of Object.values(node as Record<string, unknown>)) {
      stack.push(child);
    }
  }
}

/**
 * `KafkaClient` that validates origins, paths, headers, query values, bodies
 * and error messages before and after every request.
 */
export class SecureKafkaClient extends KafkaClient {
  private readonly origin: string;
  private readonly maxPayloadDepth: number;
  private readonly secrets: readonly string[];

  constructor(config: SecureClientConfig = {}) {
    const baseUrl = (
      config.baseUrl ?? `https://kafka.${config.region ?? DEFAULT_REGION}.amazonaws.com`
    ).replace(/\/+$/, "");
    assertSafeBaseUrl(baseUrl);
    super({ ...config, baseUrl });
    this.origin = new URL(baseUrl).origin;
    this.maxPayloadDepth = config.maxPayloadDepth ?? MAX_JSON_DEPTH;
    this.secrets = config.secrets ?? [];
  }

  /** The single origin this client may ever talk to. */
  get serviceOrigin(): string {
    return this.origin;
  }

  /** Resolves a path template, refusing traversal and origin overrides. */
  override buildUrl(pathTemplate: string, pathParams?: PathParams, query?: QueryParams): string {
    for (const value of Object.values(pathParams ?? {})) {
      assertSafePathValue(String(value));
    }
    assertSafeQuery(query);
    const url = super.buildUrl(pathTemplate, pathParams, query);
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new UnsafeInputError(`Unparseable request URL: ${url.slice(0, 128)}`);
    }
    if (parsed.origin !== this.origin) {
      throw new UnsafeInputError(`Foreign origin: ${parsed.origin}`);
    }
    assertSafeOriginPath(parsed.pathname);
    return url;
  }

  /** Dispatches one operation after sanitising every hostile input. */
  override async call<T>(
    operationId: OperationId,
    options: RequestOptions = {},
    pathParams?: PathParams,
    query?: QueryParams,
    body?: unknown
  ): Promise<T> {
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      assertSafeHeader(name, value);
    }
    assertSafeBody(body, this.maxPayloadDepth);
    try {
      return await super.call<T>(operationId, options, pathParams, query, body);
    } catch (error) {
      throw sanitizeError(error, this.secrets);
    }
  }
}

/** Creates a hostile-input hardened client with the given configuration. */
export function createSecureClient(config: SecureClientConfig = {}): SecureKafkaClient {
  return new SecureKafkaClient(config);
}

/** The redaction marker used by {@link sanitizeError}. */
export const REDACTION_MARKER = REDACTED;
