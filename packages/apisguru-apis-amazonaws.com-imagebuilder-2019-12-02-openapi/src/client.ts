import { ENDPOINT_BY_OPERATION_ID, ENDPOINTS, fillPath } from "./endpoints/index.js";
import type { EndpointRow } from "./endpoints/index.js";

export type { EndpointRow } from "./endpoints/index.js";

export interface EndpointDescriptor {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Machine-readable manifest of every operation the SDK implements. */
export const SDK_ENDPOINTS: readonly EndpointDescriptor[] = ENDPOINTS.map((endpoint) => ({
  method: endpoint.method,
  path: endpoint.path,
  operationId: endpoint.operationId,
}));

export type ParamValue = string | number | boolean | readonly (string | number)[];
export type ParamRecord = Record<string, ParamValue>;

export interface CallInput {
  readonly params?: ParamRecord;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
}

export interface RequestContext {
  readonly method: string;
  readonly url: URL;
  readonly operationId: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

export interface ClientOptions {
  /** Base endpoint, e.g. https://imagebuilder.us-east-1.amazonaws.com */
  readonly endpoint?: string;
  /** Region substituted into the default endpoint template. */
  readonly region?: string;
  /** Extra headers for every request (authorization, content type, ...). */
  readonly headers?: Record<string, string>;
  /** Hook that signs a request, e.g. AWS SigV4. */
  readonly authorize?: (context: RequestContext) => void | Promise<void>;
  /** Retries for retryable failures (429, 502, 503, 504 and network errors). */
  readonly maxRetries?: number;
  readonly retryDelayMs?: number;
  readonly fetch?: typeof fetch;
}

export class SDKError extends Error {
  readonly status: number;
  readonly operationId: string;
  readonly body: unknown;

  constructor(operationId: string, status: number, body: unknown) {
    super(`${operationId} failed with HTTP ${status}`);
    this.name = "SDKError";
    this.status = status;
    this.operationId = operationId;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_REGION = "us-east-1";

function encodeParam(value: ParamValue): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item));
  return [String(value)];
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds) * 1000;
  const date = Date.parse(header);
  if (Number.isFinite(date)) return Math.max(0, date - Date.now());
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  const type = response.headers.get("content-type") ?? "";
  if (type.includes("json")) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

export class ImageBuilderClient {
  readonly endpoint: string;
  private readonly options: ClientOptions;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ClientOptions = {}) {
    this.options = options;
    const region = options.region ?? DEFAULT_REGION;
    this.endpoint = (options.endpoint ?? `https://imagebuilder.${region}.amazonaws.com`).replace(/\/$/, "");
    this.fetchImpl = options.fetch ?? fetch;
  }

  /** Build the request context for an operation without sending it. */
  async prepare(operationId: string, input: CallInput = {}): Promise<RequestContext> {
    const endpoint = ENDPOINT_BY_OPERATION_ID.get(operationId);
    if (!endpoint) throw new Error(`unknown operation "${operationId}"`);
    const params = input.params ?? {};
    const pathParams: Record<string, string> = {};
    for (const spec of endpoint.params) {
      if (spec.in !== "path") continue;
      const value = params[spec.name];
      if (value === undefined) {
        if (spec.required) throw new Error(`missing required path parameter "${spec.name}"`);
        continue;
      }
      pathParams[spec.name] = String(value);
    }
    const url = new URL(this.endpoint + fillPath(endpoint.path, pathParams));
    for (const spec of endpoint.params) {
      if (spec.in !== "query") continue;
      const value = params[spec.name];
      if (value === undefined) {
        if (spec.required) throw new Error(`missing required query parameter "${spec.name}"`);
        continue;
      }
      for (const item of encodeParam(value)) url.searchParams.append(spec.name, item);
    }
    const headers = new Headers({ accept: "application/json", ...this.options.headers, ...input.headers });
    let body: string | undefined;
    if (input.body !== undefined) {
      body = JSON.stringify(input.body);
      if (!headers.has("content-type")) headers.set("content-type", "application/json");
    }
    const context: RequestContext = {
      method: endpoint.method,
      url,
      operationId: endpoint.operationId,
      headers,
      body,
    };
    if (this.options.authorize) await this.options.authorize(context);
    return context;
  }

  async request(operationId: string, input: CallInput = {}): Promise<unknown> {
    const context = await this.prepare(operationId, input);
    const maxRetries = this.options.maxRetries ?? 2;
    const baseDelay = this.options.retryDelayMs ?? 100;
    let attempt = 0;
    for (;;) {
      let response: Response;
      try {
        response = await this.fetchImpl(context.url, {
          method: context.method,
          headers: context.headers,
          body: context.body,
          signal: input.signal,
        });
      } catch (error) {
        if (attempt >= maxRetries) throw error;
        await sleep(baseDelay * 2 ** attempt);
        attempt += 1;
        continue;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
        const wait = parseRetryAfter(response.headers.get("retry-after")) ?? baseDelay * 2 ** attempt;
        await response.arrayBuffer();
        await sleep(wait);
        attempt += 1;
        continue;
      }
      const payload = await readBody(response);
      if (!response.ok) throw new SDKError(operationId, response.status, payload);
      return payload;
    }
  }

  /** Invoke an operation by its OpenAPI operationId. */
  call(operationId: string, input: CallInput = {}): Promise<unknown> {
    return this.request(operationId, input);
  }
}

export function createClient(options: ClientOptions = {}): ImageBuilderClient {
  return new ImageBuilderClient(options);
}

/** Convenience one-shot call using the default client configuration. */
export function callOperation(
  operationId: string,
  input: CallInput = {},
  options: ClientOptions = {},
): Promise<unknown> {
  return createClient(options).request(operationId, input);
}
