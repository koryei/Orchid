/**
 * Hardening layer for the Rekognition SDK.
 *
 * Adds hostile-input validation (bounded payloads, prototype-pollution
 * stripping, header hygiene), secret redaction for errors and logs, and a
 * single-flight token provider so concurrent callers can never race an
 * authentication refresh.
 */
import {
  DEFAULT_BASE_URL,
  RekognitionApiError,
  RekognitionClient,
  type JsonObject,
  type RekognitionClientConfig,
  type RekognitionRequest,
  type RekognitionResponse,
  type RequestOptions,
} from "./client";
import {
  MAX_JSON_DEPTH,
  assertSafeHeader,
  checkJsonBudget,
  errorDetail,
  redactSecrets,
  resolveSameOrigin,
  sanitizeJson,
} from "./http";

/** Maximum number of JSON nodes accepted in one request payload. */
export const MAX_REQUEST_NODES = 100_000;

/** Maximum nesting depth accepted in one request payload. */
export const MAX_REQUEST_DEPTH = 24;

/**
 * Validates header names and values, rejecting CRLF/NUL injection and
 * attempts to override the request target.
 *
 * @returns a copy of the accepted headers.
 */
export function validateHeaders(
  headers: Record<string, string> | undefined
): Record<string, string> {
  const accepted: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers ?? {})) {
    assertSafeHeader(name, value);
    accepted[name] = value;
  }
  return accepted;
}

/**
 * Validates and sanitises one request payload.
 *
 * @throws Error when the payload is not an object, exceeds the depth/node
 * budget, or contains a hostile key.
 */
export function validateRequestInput(input: unknown): JsonObject {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Request payload must be a JSON object");
  }
  const problem = checkJsonBudget(input, MAX_REQUEST_DEPTH, MAX_REQUEST_NODES);
  if (problem !== null) {
    throw new Error(problem);
  }
  return sanitizeJson(input) as JsonObject;
}

/** Recursively redacts credentials from every string of a JSON value. */
export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return redactSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[redactSecrets(key)] = redactValue(item, depth + 1);
    }
    return out;
  }
  return value;
}

/** Rebuilds an API error with redacted message and body. */
export function redactApiError(error: RekognitionApiError): RekognitionApiError {
  const detail = redactSecrets(errorDetail(error.body));
  const message = detail.length > 0 ? `${error.message}${detail}` : error.message;
  return new RekognitionApiError(redactSecrets(message), error.status, redactValue(error.body));
}

/** Redacts credentials from an error message in place and returns the error. */
export function redactError(error: unknown): unknown {
  if (error instanceof RekognitionApiError) {
    return redactApiError(error);
  }
  if (error instanceof Error) {
    error.message = redactSecrets(error.message);
  }
  return error;
}

/**
 * Rekognition client that refuses hostile configuration, sanitises every
 * payload before dispatch and redacts credentials from thrown errors.
 */
export class SecureRekognitionClient extends RekognitionClient {
  constructor(config: RekognitionClientConfig = {}) {
    resolveSameOrigin(config.baseUrl ?? DEFAULT_BASE_URL, "/");
    super({ ...config, headers: validateHeaders(config.headers) });
  }

  override async invoke(
    operationId: string,
    input: RekognitionRequest = {},
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    const safeInput = validateRequestInput(input);
    const safeOptions: RequestOptions | undefined =
      options === undefined
        ? undefined
        : { ...options, headers: validateHeaders(options.headers) };
    try {
      return await super.invoke(operationId, safeInput, safeOptions);
    } catch (error) {
      throw redactError(error);
    }
  }
}

/** Creates a hardened client. */
export function createSecureClient(config: RekognitionClientConfig = {}): SecureRekognitionClient {
  return new SecureRekognitionClient(config);
}

/** Minimal shape of an MCP tool needed to validate its input. */
export interface SchemaTool {
  readonly inputSchema: { parse: (input: unknown) => unknown };
}

/**
 * Validates MCP tool input against the payload budget before running the Zod
 * schema, so oversized or deeply nested payloads are rejected in bounded
 * time instead of being walked item by item.
 */
export function parseToolInput(tool: SchemaTool, input: unknown): JsonObject {
  const problem = checkJsonBudget(input, MAX_REQUEST_DEPTH, MAX_REQUEST_NODES);
  if (problem !== null) {
    throw new Error(problem);
  }
  return tool.inputSchema.parse(sanitizeJson(input)) as JsonObject;
}

/** One refreshed credential and its lifetime. */
export interface TokenResult {
  token: string;
  expiresInMs?: number;
}

/** Configuration for {@link TokenProvider}. */
export interface TokenProviderOptions {
  refresh: () => Promise<TokenResult>;
  now?: () => number;
  skewMs?: number;
}

/**
 * Single-flight credential provider.
 *
 * Concurrent callers always share one in-flight refresh, so a burst of
 * requests can never trigger a refresh stampede or observe a half-written
 * token.
 */
export class TokenProvider {
  private readonly refreshImpl: () => Promise<TokenResult>;
  private readonly clock: () => number;
  private readonly skewMs: number;
  private token: string | null = null;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(options: TokenProviderOptions) {
    this.refreshImpl = options.refresh;
    this.clock = options.now ?? (() => Date.now());
    this.skewMs = options.skewMs ?? 0;
  }

  /** Number of refreshes actually performed. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Returns a valid token, refreshing at most once for concurrent callers. */
  async getToken(): Promise<string> {
    if (this.token !== null && this.clock() < this.expiresAt - this.skewMs) {
      return this.token;
    }
    if (this.inflight === null) {
      this.inflight = this.refreshToken().finally(() => {
        this.inflight = null;
      });
    }
    return this.inflight;
  }

  /** Drops the cached token so the next call refreshes. */
  invalidate(): void {
    this.token = null;
    this.expiresAt = 0;
  }

  /** Builds an `Authorization` header from a valid token. */
  async authorizationHeader(): Promise<Record<string, string>> {
    const token = await this.getToken();
    return { Authorization: `Bearer ${token}` };
  }

  private async refreshToken(): Promise<string> {
    this.refreshes += 1;
    const result = await this.refreshImpl();
    this.token = result.token;
    this.expiresAt = this.clock() + (result.expiresInMs ?? 0);
    return result.token;
  }
}
